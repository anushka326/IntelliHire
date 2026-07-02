"""
IntelliHire — RBAC Configuration

Externalized role-permission mapping. Roles are simply collections of permissions.
To add a new role (e.g., HiringManager, Interviewer, SuperAdmin), add a new entry
here — no endpoint logic changes required.

Role Hierarchy:  Viewer < Recruiter < Admin
"""

from backend.security.permissions import Permissions as P

# ---------------------------------------------------------------------------
# Role → Permission Mapping
# ---------------------------------------------------------------------------

ROLE_PERMISSIONS = {
    # -------------------------------------------------------------------------
    # ADMIN — Full system authority
    # -------------------------------------------------------------------------
    "Admin": P.all_permissions(),

    # -------------------------------------------------------------------------
    # RECRUITER — Primary hiring user
    # -------------------------------------------------------------------------
    "Recruiter": [
        # Account
        P.MANAGE_OWN_PROFILE,

        # Jobs
        P.CREATE_JOB,
        P.EDIT_OWN_JOB,
        P.DELETE_OWN_JOB,
        P.CLONE_JOB,
        P.VIEW_JOBS,
        P.TRIGGER_MATCHING,

        # Candidates
        P.VIEW_CANDIDATES,
        P.SEARCH_CANDIDATES,
        P.VIEW_CANDIDATE_PROFILE,
        P.VIEW_AI_CONFIDENCE_METRICS,
        P.VIEW_INTERNAL_NOTES,

        # AI Features
        P.SEMANTIC_SEARCH,
        P.VIEW_AI_RANKING,
        P.VIEW_AI_EXPLANATION,
        P.VIEW_HIDDEN_TALENT,
        P.GENERATE_INTERVIEW_QUESTIONS,

        # Shortlisting & Interview
        P.SHORTLIST_CANDIDATES,
        P.ADD_INTERVIEW_NOTES,
        P.ADD_INTERVIEW_FEEDBACK,

        # Analytics (limited)
        P.VIEW_ANALYTICS,

        # Export
        P.EXPORT_DATA,
        P.EXPORT_CSV,
        P.EXPORT_JSON,
        P.EXPORT_PDF,
    ],

    # -------------------------------------------------------------------------
    # VIEWER — Read-only access for HR Managers, Stakeholders, Panel Members
    # -------------------------------------------------------------------------
    "Viewer": [
        # Account
        P.MANAGE_OWN_PROFILE,

        # Jobs (read-only)
        P.VIEW_JOBS,

        # Candidates (read-only)
        P.VIEW_CANDIDATES,
        P.SEARCH_CANDIDATES,
        P.VIEW_CANDIDATE_PROFILE,

        # AI (view results only)
        P.VIEW_AI_RANKING,
        P.VIEW_AI_EXPLANATION,
        P.VIEW_HIDDEN_TALENT,

        # Analytics (read-only)
        P.VIEW_ANALYTICS,

        # Export capabilities
        P.EXPORT_DATA,
        P.EXPORT_CSV,
    ],
}

# ---------------------------------------------------------------------------
# Role Hierarchy (for future role inheritance / escalation checks)
# ---------------------------------------------------------------------------
ROLE_HIERARCHY = {
    "Viewer": 0,
    "Recruiter": 1,
    "Admin": 2,
}

# ---------------------------------------------------------------------------
# Configurable Flags
# ---------------------------------------------------------------------------
# If True, Admins can self-register via the public signup page.
# Override via env var ALLOW_ADMIN_SELF_REGISTER=true
ALLOW_ADMIN_SELF_REGISTER = False

# Number of consecutive failed login attempts before account lockout
MAX_FAILED_LOGIN_ATTEMPTS = 5

# Lockout window in minutes — resets after this period
FAILED_LOGIN_WINDOW_MINUTES = 15

# Fields that require field-level permission checks
FIELD_PERMISSIONS = {
    "email": P.VIEW_PII,
    "phone": P.VIEW_PII,
    "address": P.VIEW_PII,
    "resume_content": P.VIEW_PII,
    "salary_expectations": P.VIEW_SALARY_EXPECTATIONS,
    "recruiter_notes": P.VIEW_INTERNAL_NOTES,
    "interview_feedback": P.VIEW_INTERNAL_NOTES,
    "recruiter_comments": P.VIEW_INTERNAL_NOTES,
    "ai_confidence": P.VIEW_AI_CONFIDENCE_METRICS,
    "is_honeypot": P.VIEW_HONEYPOT_DATA,
    "honeypot_reasons": P.VIEW_HONEYPOT_DATA,
}
