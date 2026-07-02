"""
IntelliHire — Seed Admin Account Script

Creates the first Admin account. Idempotent — skips if admin already exists.

Usage:
    python backend/scripts/seed_admin.py --username admin --password admin123
    python backend/scripts/seed_admin.py   (interactive prompt for password)
"""

import os
import sys
import argparse
import getpass

# Add project root to Python path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

from datetime import datetime
from backend.services.mongodb_service import MongoDBService
from backend.security.security_service import SecurityService


def validate_password(password: str) -> tuple:
    """Enforce platform password policy."""
    if len(password) < 5:
        return False, "Password must be at least 5 characters long."
    if len(password) > 128:
        return False, "Password must not exceed 128 characters."
    return True, ""


def seed_admin(username: str, password: str):
    """Create the admin account if it doesn't already exist."""
    existing = MongoDBService.find_one("users", {"username": username})
    if existing:
        print(f"[SKIP] User '{username}' already exists with role '{existing.get('role')}'.")
        return False

    password_hash = SecurityService.hash_password(password)
    user_doc = {
        "username": username,
        "password_hash": password_hash,
        "role": "Admin",
        "is_active": True,
        "created_at": datetime.utcnow(),
        "created_by": "system_seed",
        "last_login": None,
    }
    uid = MongoDBService.insert_one("users", user_doc)
    if uid:
        print(f"[OK] Admin account '{username}' created successfully (ID: {uid}).")
        return True
    else:
        print("[ERROR] Failed to create admin account. Check database connectivity.")
        return False


def main():
    parser = argparse.ArgumentParser(description="Seed the first IntelliHire Admin account.")
    parser.add_argument("--username", type=str, default="admin", help="Admin username (default: admin)")
    parser.add_argument("--password", type=str, default=None, help="Admin password (prompted interactively if not provided)")
    args = parser.parse_args()

    username = args.username.strip()
    password = args.password

    # Interactive password prompt if not supplied via CLI
    if not password:
        print(f"Creating Admin account for username: '{username}'")
        print("Password policy: minimum 5 characters")
        while True:
            password = getpass.getpass("Enter password: ")
            confirm = getpass.getpass("Confirm password: ")
            if password != confirm:
                print("[ERROR] Passwords do not match. Try again.")
                continue
            is_valid, err_msg = validate_password(password)
            if not is_valid:
                print(f"[ERROR] {err_msg}")
                continue
            break
    else:
        is_valid, err_msg = validate_password(password)
        if not is_valid:
            print(f"[ERROR] {err_msg}")
            sys.exit(1)

    seed_admin(username, password)


if __name__ == "__main__":
    main()
