"""
IntelliHire — Permission Constants & Definitions

All permission constants are defined here as a single source of truth.
Roles simply map to collections of these permissions.
New roles (e.g., HiringManager, Interviewer) can be added by
creating a new entry in rbac_config.py without changing endpoint logic.
"""


class Permissions:
    """Granular permission constants for the IntelliHire RBAC system."""

    # --- Authentication & Account ---
    MANAGE_OWN_PROFILE = "manage_own_profile"

    # --- User Management ---
    MANAGE_USERS = "manage_users"
    CREATE_USER = "create_user"
    EDIT_USER = "edit_user"
    DELETE_USER = "delete_user"
    RESET_USER_PASSWORD = "reset_user_password"
    VIEW_USER_ACTIVITY = "view_user_activity"
    ASSIGN_ROLES = "assign_roles"

    # --- Job Management ---
    CREATE_JOB = "create_job"
    EDIT_OWN_JOB = "edit_own_job"
    EDIT_ANY_JOB = "edit_any_job"
    DELETE_OWN_JOB = "delete_own_job"
    DELETE_ANY_JOB = "delete_any_job"
    CLONE_JOB = "clone_job"
    VIEW_JOBS = "view_jobs"
    TRIGGER_MATCHING = "trigger_matching"
    FORCE_REMATCH = "force_rematch"

    # --- Candidate Management ---
    VIEW_CANDIDATES = "view_candidates"
    EDIT_CANDIDATE = "edit_candidate"
    DELETE_CANDIDATE = "delete_candidate"
    SEARCH_CANDIDATES = "search_candidates"
    VIEW_CANDIDATE_PROFILE = "view_candidate_profile"

    # --- Candidate Field-Level Permissions ---
    VIEW_PII = "view_pii"  # email, phone, address
    VIEW_SALARY_EXPECTATIONS = "view_salary_expectations"
    VIEW_INTERNAL_NOTES = "view_internal_notes"  # recruiter notes, interview feedback
    VIEW_AI_CONFIDENCE_METRICS = "view_ai_confidence_metrics"
    VIEW_HONEYPOT_DATA = "view_honeypot_data"

    # --- AI & Matching ---
    SEMANTIC_SEARCH = "semantic_search"
    VIEW_AI_RANKING = "view_ai_ranking"
    VIEW_AI_EXPLANATION = "view_ai_explanation"
    VIEW_HIDDEN_TALENT = "view_hidden_talent"
    GENERATE_INTERVIEW_QUESTIONS = "generate_interview_questions"

    # --- AI Administration ---
    MANAGE_AI = "manage_ai"
    REBUILD_FAISS = "rebuild_faiss"
    TUNE_RANKING = "tune_ranking"
    MANAGE_SYNONYMS = "manage_synonyms"
    RECOMPUTE_EMBEDDINGS = "recompute_embeddings"

    # --- Analytics ---
    VIEW_ANALYTICS = "view_analytics"
    VIEW_PLATFORM_ANALYTICS = "view_platform_analytics"
    EXPORT_ANALYTICS = "export_analytics"

    # --- Export ---
    EXPORT_DATA = "export_data"
    EXPORT_CSV = "export_csv"
    EXPORT_JSON = "export_json"
    EXPORT_PDF = "export_pdf"

    # --- Shortlisting & Interview ---
    SHORTLIST_CANDIDATES = "shortlist_candidates"
    ADD_INTERVIEW_NOTES = "add_interview_notes"
    ADD_INTERVIEW_FEEDBACK = "add_interview_feedback"

    # --- Audit & Security ---
    VIEW_AUDIT_LOGS = "view_audit_logs"
    VIEW_SECURITY_LOGS = "view_security_logs"
    EXPORT_LOGS = "export_logs"
    MANAGE_SECURITY = "manage_security"

    # --- System Configuration ---
    MANAGE_SYSTEM = "manage_system"
    VIEW_SYSTEM_HEALTH = "view_system_health"
    MANAGE_DATABASE = "manage_database"
    CONFIGURE_AI_MODELS = "configure_ai_models"

    @classmethod
    def all_permissions(cls):
        """Return all permission strings defined in this class."""
        return [
            value for key, value in vars(cls).items()
            if isinstance(value, str) and not key.startswith("_")
        ]
