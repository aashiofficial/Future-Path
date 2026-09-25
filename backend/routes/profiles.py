"""Profiles API — CRUD for candidate profiles.

GET  /api/profiles/me       — get current user's profile
POST /api/profiles          — create profile for current user
PUT  /api/profiles/me       — update current user's profile
"""
from typing import Any, Optional
from fastapi import APIRouter, HTTPException, Depends, Header
from pydantic import BaseModel

from services.supabase_client import get_supabase
from utils.config import get_settings

router = APIRouter(prefix="/profiles", tags=["profiles"])


# ------------------------------------------------------------------
# Auth dependency — extract user_id from JWT Bearer token
# ------------------------------------------------------------------

def get_current_user(authorization: Optional[str] = Header(None)) -> str:
    """Verify the JWT and return the user_id.

    Uses the Supabase service client to verify the token server-side.
    The browser never holds the service role key.
    """
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid authorization header")

    token = authorization.replace("Bearer ", "")

    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_anon_key:
        raise HTTPException(status_code=503, detail="Supabase is not configured")

    # Use the anon client to verify the user's JWT
    from supabase import create_client
    client = create_client(settings.supabase_url, settings.supabase_anon_key)

    try:
        # The anon client can verify a user's JWT by calling auth.get_user
        response = client.auth.get_user(token)
        if response and response.user:
            return response.user.id
    except Exception:
        pass

    raise HTTPException(status_code=401, detail="Invalid or expired token")


# ------------------------------------------------------------------
# Request / Response models
# ------------------------------------------------------------------

class ProfileCreate(BaseModel):
    """Fields allowed when creating a new profile."""
    full_name: str = ""
    headline: str = ""
    email: str = ""
    phone: str = ""
    location: str = ""
    github: str = ""
    linkedin: str = ""
    portfolio: str = ""
    summary: str = ""
    skills: list[dict[str, Any]] = []
    experience: list[dict[str, Any]] = []
    education: list[dict[str, Any]] = []
    projects: list[dict[str, Any]] = []
    target_roles: list[str] = []
    expected_salary_range: str = ""
    preferred_work_type: str = ""
    resume_file_name: Optional[str] = None
    profile_completeness: int = 0


class ProfileUpdate(BaseModel):
    """Fields allowed when updating a profile (all optional)."""
    full_name: Optional[str] = None
    headline: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    github: Optional[str] = None
    linkedin: Optional[str] = None
    portfolio: Optional[str] = None
    summary: Optional[str] = None
    skills: Optional[list[dict[str, Any]]] = None
    experience: Optional[list[dict[str, Any]]] = None
    education: Optional[list[dict[str, Any]]] = None
    projects: Optional[list[dict[str, Any]]] = None
    target_roles: Optional[list[str]] = None
    expected_salary_range: Optional[str] = None
    preferred_work_type: Optional[str] = None
    resume_file_name: Optional[str] = None
    resume_uploaded_at: Optional[str] = None
    last_parsed_notes: Optional[list[str]] = None
    profile_completeness: Optional[int] = None
    roadmap_progress: Optional[dict[str, bool]] = None


# ------------------------------------------------------------------
# Endpoints
# ------------------------------------------------------------------

@router.get("/me")
async def get_profile(user_id: str = Depends(get_current_user)) -> dict:
    """Get the current user's profile."""
    sb = get_supabase()
    result = sb.table("profiles").select("*").eq("user_id", user_id).execute()

    if not result.data:
        raise HTTPException(status_code=404, detail="Profile not found. Create one first.")

    return result.data[0]


@router.post("", status_code=201)
async def create_profile(
    profile: ProfileCreate,
    user_id: str = Depends(get_current_user),
) -> dict:
    """Create a new profile for the current user."""
    sb = get_supabase()

    # Check if profile already exists
    existing = sb.table("profiles").select("id").eq("user_id", user_id).execute()
    if existing.data:
        raise HTTPException(status_code=409, detail="Profile already exists. Use PUT to update.")

    row = profile.model_dump()
    # Don't send an unset roadmap_progress: older profiles tables may not have
    # the column yet (PGRST204) and Postgres' DEFAULT '{}' covers it anyway.
    if row.get("roadmap_progress") is None:
        row.pop("roadmap_progress", None)
    row["user_id"] = user_id

    result = sb.table("profiles").insert(row).execute()

    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create profile.")

    return result.data[0]


@router.put("/me")
async def update_profile(
    profile: ProfileUpdate,
    user_id: str = Depends(get_current_user),
) -> dict:
    """Update the current user's profile."""
    sb = get_supabase()

    # Only include non-None fields in the update
    updates = {k: v for k, v in profile.model_dump().items() if v is not None}

    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update.")

    result = sb.table("profiles").update(updates).eq("user_id", user_id).execute()

    if not result.data:
        raise HTTPException(status_code=404, detail="Profile not found. Create one first.")

    return result.data[0]
