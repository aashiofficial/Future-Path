"""Applications API — persist the candidate's tracked pipeline.

PUT  /api/applications  — full-list sync (upsert + prune stale rows)
GET  /api/applications  — list the user's applications

The frontend owns IDs (client_id = ApplicationItem.id). The sync endpoint
replaces the stored set with the sent set: rows are upserted on
(user_id, client_id) and rows absent from the payload are deleted. This
mirrors the profile's last-write-wins model and keeps the client simple.
"""
from typing import Any, Optional
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel

from routes.profiles import get_current_user
from services.supabase_client import get_supabase

router = APIRouter(prefix="/applications", tags=["applications"])


class OutcomeFeedbackIn(BaseModel):
    stageReached: str = ""
    feedbackCategory: Optional[str] = None
    learningsNote: str = ""
    suggestedSkillAdjustment: Optional[str] = None
    interviewQuestionsEncountered: Optional[list[str]] = None
    loggedAt: str = ""


class ApplicationIn(BaseModel):
    """Fields allowed on sync — mirrors the frontend ApplicationItem."""
    id: str
    jobId: str = ""
    company: str = ""
    role: str = ""
    location: str = ""
    salaryRange: Optional[str] = None
    stage: str = "SAVED"
    appliedDate: Optional[str] = None
    lastUpdated: str = ""
    notes: str = ""
    atsScoreAtApplication: int = 0
    matchScoreAtApplication: Optional[int] = None
    resumeVersionUsed: Optional[str] = None
    applicationMethod: Optional[str] = None
    browserAgentReady: bool = False
    browserAgentStatus: Optional[str] = None
    outcomeFeedback: Optional[OutcomeFeedbackIn] = None


class ApplicationsSync(BaseModel):
    applications: list[ApplicationIn]


VALID_STAGES = {"SAVED", "APPLIED", "INTERVIEWING", "OFFER", "REJECTED"}


def _to_row(app: ApplicationIn, user_id: str) -> dict[str, Any]:
    if app.stage not in VALID_STAGES:
        raise HTTPException(status_code=400, detail=f"Invalid stage '{app.stage}'.")
    return {
        "user_id": user_id,
        "client_id": app.id,
        "job_id": app.jobId,
        "company": app.company,
        "role": app.role,
        "location": app.location,
        "salary_range": app.salaryRange,
        "stage": app.stage,
        "applied_date": app.appliedDate,
        "last_updated": app.lastUpdated,
        "notes": app.notes,
        "ats_score_at_application": app.atsScoreAtApplication,
        "match_score_at_application": app.matchScoreAtApplication,
        "resume_version_used": app.resumeVersionUsed,
        "application_method": app.applicationMethod,
        "browser_agent_ready": app.browserAgentReady,
        "browser_agent_status": app.browserAgentStatus,
        "outcome_feedback": app.outcomeFeedback.model_dump() if app.outcomeFeedback else None,
    }


def _to_item(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["client_id"],
        "jobId": row.get("job_id") or "",
        "company": row.get("company") or "",
        "role": row.get("role") or "",
        "location": row.get("location") or "",
        "salaryRange": row.get("salary_range"),
        "stage": row.get("stage") or "SAVED",
        "appliedDate": row.get("applied_date"),
        "lastUpdated": row.get("last_updated") or "",
        "notes": row.get("notes") or "",
        "atsScoreAtApplication": row.get("ats_score_at_application") or 0,
        "matchScoreAtApplication": row.get("match_score_at_application"),
        "resumeVersionUsed": row.get("resume_version_used"),
        "applicationMethod": row.get("application_method"),
        "browserAgentReady": bool(row.get("browser_agent_ready")),
        "browserAgentStatus": row.get("browser_agent_status"),
        "outcomeFeedback": row.get("outcome_feedback"),
    }


@router.get("")
async def list_applications(user_id: str = Depends(get_current_user)) -> dict:
    sb = get_supabase()
    result = (
        sb.table("applications")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .execute()
    )
    return {"applications": [_to_item(r) for r in result.data]}


@router.put("")
async def sync_applications(
    payload: ApplicationsSync,
    user_id: str = Depends(get_current_user),
) -> dict:
    """Full-list sync: upsert the payload, delete rows missing from it."""
    sb = get_supabase()

    rows = [_to_item_row_check(a, user_id) for a in payload.applications]
    incoming_ids = {a.id for a in payload.applications}

    if rows:
        sb.table("applications").upsert(
            rows, on_conflict="user_id,client_id"
        ).execute()

    # Prune rows the client no longer has.
    existing = (
        sb.table("applications")
        .select("client_id")
        .eq("user_id", user_id)
        .execute()
    )
    stale = [r["client_id"] for r in existing.data if r["client_id"] not in incoming_ids]
    if stale:
        sb.table("applications").delete().eq("user_id", user_id).in_(
            "client_id", stale
        ).execute()

    return {"saved": len(rows), "pruned": len(stale)}


def _to_item_row_check(app: ApplicationIn, user_id: str) -> dict[str, Any]:
    return _to_row(app, user_id)
