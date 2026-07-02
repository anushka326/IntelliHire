import os
import uuid
import datetime
import logging
from typing import List, Optional, Any
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from backend.services.mongodb_service import MongoDBService
from backend.security.permissions import Permissions
from backend.security.rbac_config import (
    ROLE_PERMISSIONS,
    ROLE_HIERARCHY,
    FIELD_PERMISSIONS,
    MAX_FAILED_LOGIN_ATTEMPTS,
    FAILED_LOGIN_WINDOW_MINUTES,
)

logger = logging.getLogger("security_service")

# Security configurations
SECRET_KEY = os.getenv("JWT_SECRET_KEY", "supersecretkeyforintellihiredevelopment123!")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/auth/login")


# ---------------------------------------------------------------------------
# Correlation / Request ID
# ---------------------------------------------------------------------------
def generate_correlation_id() -> str:
    """Generate a unique correlation ID for request tracing in audit logs."""
    return str(uuid.uuid4())


# ---------------------------------------------------------------------------
# Core Security Service
# ---------------------------------------------------------------------------
class SecurityService:
    @classmethod
    def hash_password(cls, password: str) -> str:
        return pwd_context.hash(password)

    @classmethod
    def verify_password(cls, plain_password: str, hashed_password: str) -> bool:
        return pwd_context.verify(plain_password, hashed_password)

    @classmethod
    def create_access_token(cls, data: dict, expires_delta: Optional[datetime.timedelta] = None) -> str:
        to_encode = data.copy()
        if expires_delta:
            expire = datetime.datetime.utcnow() + expires_delta
        else:
            expire = datetime.datetime.utcnow() + datetime.timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        to_encode.update({"exp": expire})
        encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
        return encoded_jwt

    @classmethod
    def decode_access_token(cls, token: str) -> Optional[dict]:
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            return payload
        except JWTError:
            return None

    @classmethod
    async def get_current_user(cls, token: str = Depends(oauth2_scheme)):
        credentials_exception = HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
        payload = cls.decode_access_token(token)
        if payload is None:
            raise credentials_exception
            
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
            
        user = MongoDBService.find_one("users", {"username": username})
        if user is None:
            raise credentials_exception

        # Check if the account is active
        if not user.get("is_active", True):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is disabled. Contact your administrator."
            )
            
        # Convert ObjectId to string
        user["_id"] = str(user["_id"])
        # Remove password hash for safety
        user.pop("password_hash", None)
        return user

    @classmethod
    def validate_password_policy(cls, password: str) -> tuple:
        """
        Validate password against platform policy.
        Returns (is_valid: bool, error_message: str).
        """
        if len(password) < 5:
            return False, "Password must be at least 5 characters long."
        if len(password) > 128:
            return False, "Password must not exceed 128 characters."
        return True, ""


# ---------------------------------------------------------------------------
# Permission-Based Authorization
# ---------------------------------------------------------------------------
class PermissionChecker:
    """
    FastAPI dependency that checks if the current user has a specific permission.
    Uses permission-based middleware rather than role-based checks.
    Roles are simply collections of permissions defined in rbac_config.py.
    """
    def __init__(self, required_permission: str):
        self.required_permission = required_permission

    def __call__(self, current_user: dict = Depends(SecurityService.get_current_user)):
        user_role = current_user.get("role", "Viewer")
        user_permissions = ROLE_PERMISSIONS.get(user_role, [])

        if self.required_permission not in user_permissions:
            log_security_event(
                username=current_user.get("username", "unknown"),
                event_type="unauthorized_access",
                details=f"Permission denied: {self.required_permission}. Role: {user_role}",
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Insufficient permissions. Required: {self.required_permission}."
            )
        return current_user


class RoleChecker:
    """Legacy role-based checker. Prefer PermissionChecker for new endpoints."""
    def __init__(self, allowed_roles: List[str]):
        self.allowed_roles = allowed_roles

    def __call__(self, current_user: dict = Depends(SecurityService.get_current_user)):
        user_role = current_user.get("role", "Viewer")
        if user_role not in self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Operation not permitted. Required roles: {self.allowed_roles}. Current role: {user_role}."
            )
        return current_user


# ---------------------------------------------------------------------------
# Permission Helpers
# ---------------------------------------------------------------------------
def has_permission(user: dict, permission: str) -> bool:
    """Check if a user has a specific permission based on their role."""
    role = user.get("role", "Viewer")
    return permission in ROLE_PERMISSIONS.get(role, [])


def get_user_permissions(user: dict) -> List[str]:
    """Return list of all permissions for this user's role."""
    role = user.get("role", "Viewer")
    return ROLE_PERMISSIONS.get(role, [])


# ---------------------------------------------------------------------------
# PII & Field-Level Masking
# ---------------------------------------------------------------------------
MASKED_VALUE = "••• Restricted •••"
RESTRICTED_INDICATOR = "[Restricted by your role]"


def mask_pii(data: dict, user: dict) -> dict:
    """
    Apply field-level authorization masking.
    Instead of simply hiding fields, replaces them with a restricted indicator
    so the user understands why data is hidden.
    """
    if not data or not isinstance(data, dict):
        return data

    user_permissions = get_user_permissions(user)
    masked = data.copy()

    for field_name, required_perm in FIELD_PERMISSIONS.items():
        if field_name in masked and required_perm not in user_permissions:
            masked[field_name] = RESTRICTED_INDICATOR
            masked[f"_{field_name}_restricted"] = True

    # Deep masking for nested profile fields
    if "profile" in masked and isinstance(masked["profile"], dict):
        profile = masked["profile"].copy()
        for field_name in ["email", "phone", "address"]:
            if field_name in profile and Permissions.VIEW_PII not in user_permissions:
                profile[field_name] = RESTRICTED_INDICATOR
                profile[f"_{field_name}_restricted"] = True
        masked["profile"] = profile

    return masked


def mask_pii_for_export(data: dict, user: dict) -> dict:
    """
    Apply PII masking for export with stricter rules.
    Completely removes restricted fields from export data.
    """
    if not data:
        return data

    user_permissions = get_user_permissions(user)
    masked = {}

    for key, value in data.items():
        required_perm = FIELD_PERMISSIONS.get(key)
        if required_perm and required_perm not in user_permissions:
            continue  # Skip restricted fields in exports
        masked[key] = value

    return masked


# ---------------------------------------------------------------------------
# Audit Logging with Correlation ID
# ---------------------------------------------------------------------------
def log_audit(
    username: str,
    action: str,
    details: str,
    category: str = "general",
    role: str = "",
    correlation_id: str = "",
    ip_address: str = "",
    before_values: dict = None,
    after_values: dict = None,
):
    """
    Record an audit log entry with full traceability.
    Every entry gets a unique correlation_id for request tracing.
    """
    if not correlation_id:
        correlation_id = generate_correlation_id()

    audit_entry = {
        "correlation_id": correlation_id,
        "timestamp": datetime.datetime.utcnow(),
        "username": username,
        "role": role,
        "action": action,
        "category": category,
        "details": details,
        "ip_address": ip_address,
    }

    if before_values:
        audit_entry["before_values"] = before_values
    if after_values:
        audit_entry["after_values"] = after_values

    try:
        MongoDBService.insert_one("audit_logs", audit_entry)
    except Exception as e:
        logger.error(f"Failed to write audit log: {e}")


def log_security_event(
    username: str,
    event_type: str,
    details: str,
    ip_address: str = "",
    correlation_id: str = "",
):
    """
    Record a security event (failed logins, unauthorized access, lockouts).
    """
    if not correlation_id:
        correlation_id = generate_correlation_id()

    event = {
        "correlation_id": correlation_id,
        "timestamp": datetime.datetime.utcnow(),
        "username": username,
        "event_type": event_type,
        "details": details,
        "ip_address": ip_address,
    }

    try:
        MongoDBService.insert_one("security_logs", event)
    except Exception as e:
        logger.error(f"Failed to write security event: {e}")


# ---------------------------------------------------------------------------
# Account Lockout
# ---------------------------------------------------------------------------
def check_account_lockout(username: str) -> tuple:
    """
    Check if an account is locked due to failed login attempts.
    Returns (is_locked: bool, remaining_seconds: int).
    """
    try:
        cutoff = datetime.datetime.utcnow() - datetime.timedelta(minutes=FAILED_LOGIN_WINDOW_MINUTES)
        failed_attempts = MongoDBService.find_all(
            "security_logs",
            {
                "username": username,
                "event_type": "failed_login",
                "timestamp": {"$gte": cutoff},
            },
            limit=MAX_FAILED_LOGIN_ATTEMPTS + 1,
        )
        count = len(list(failed_attempts))
        if count >= MAX_FAILED_LOGIN_ATTEMPTS:
            # Find the most recent failed attempt to calculate remaining lockout
            latest = MongoDBService.find_all(
                "security_logs",
                {
                    "username": username,
                    "event_type": "failed_login",
                },
                limit=1,
                sort=[("timestamp", -1)],
            )
            latest_list = list(latest)
            if latest_list:
                lockout_end = latest_list[0]["timestamp"] + datetime.timedelta(minutes=FAILED_LOGIN_WINDOW_MINUTES)
                remaining = (lockout_end - datetime.datetime.utcnow()).total_seconds()
                if remaining > 0:
                    return True, int(remaining)
        return False, 0
    except Exception as e:
        logger.error(f"Error checking account lockout: {e}")
        return False, 0


# ---------------------------------------------------------------------------
# Admin Self-Protection
# ---------------------------------------------------------------------------
def check_admin_self_protection(acting_user: dict, target_user_id: str, action: str) -> None:
    """
    Prevent an Admin from changing their own role, disabling, or deleting
    their own account. Requires another Admin for these operations.
    Also prevents disabling, demoting, or deleting the last active Admin account.
    """
    acting_user_id = str(acting_user.get("_id", ""))
    if acting_user_id == target_user_id and action in ("change_role", "disable", "delete"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Cannot {action} your own account. Another Admin must perform this operation to prevent lockout."
        )

    # Prevent locking out the last active Admin
    from bson import ObjectId
    target_query = {"_id": target_user_id}
    try:
        if len(target_user_id) == 24 and all(c in "0123456789abcdefABCDEF" for c in target_user_id):
            target_query = {"_id": ObjectId(target_user_id)}
    except Exception:
        pass

    target_user = MongoDBService.find_one("users", target_query)
    if target_user and target_user.get("role") == "Admin":
        if action in ("disable", "delete", "change_role"):
            active_admins = MongoDBService.get_collection("users").count_documents({"role": "Admin", "is_active": {"$ne": False}})
            if target_user.get("is_active", True) is not False:
                if active_admins <= 1:
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail=f"Operation denied. User '{target_user.get('username')}' is the last active Admin account on the platform."
                    )


# ---------------------------------------------------------------------------
# Export Watermark Metadata
# ---------------------------------------------------------------------------
def generate_export_watermark(user: dict, job_id: str = "", export_format: str = "") -> dict:
    """Generate watermark metadata for auditing exported reports."""
    return {
        "_export_metadata": {
            "exported_by": user.get("username", "unknown"),
            "export_time": datetime.datetime.utcnow().isoformat() + "Z",
            "user_role": user.get("role", "unknown"),
            "job_id": job_id,
            "format": export_format,
        }
    }
