"""Saved job analyses API — persist analysis results across sessions.

PUT  /api/analyses  — full-list sync (upsert + prune, same model as applications)
GET  /api/analyses  — list the user's saved analyses
"""
from typing import Any
from fastapi import APIRouter, Depends
from pydantic import BaseModel

from routes.profiles import get_current_user
from services.supabase_client import get_supabase

router = APIRouter(prefix="/analyses", tags=["analyses"])


class AnalysisIn(BaseModel):
    id: str
    jobId: str = ""
    jobTitle: str = ""
    company: str = ""
    matchScore: int = 0
    atsScore: int = 0
    result: dict[str, Any] = {}


class AnalysesSync(BaseModel):
    analyses: list[AnalysisIn]


def _to_row(a: AnalysisIn, user_id: str) -> dict[str, Any]:
    return {
        "user_id": user_id,
        "client_id": a.id,
        "job_id": a.jobId,
        "job_title": a.jobTitle,
        "company": a.company,
        "match_score": a.matchScore,
        "ats_score": a.atsScore,
        "result": a.result,
    }


def _to_item(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["client_id"],
        "jobId": row.get("job_id") or "",
        "jobTitle": row.get("job_title") or "",
        "company": row.get("company") or "",
        "matchScore": row.get("match_score") or 0,
        "atsScore": row.get("ats_score") or 0,
        "result": row.get("result") or {},
    }


@router.get("")
async def list_analyses(user_id: str = Depends(get_current_user)) -> dict:
    sb = get_supabase()
    result = (
        sb.table("job_analyses")
        .select("*")
        .eq("user_id", user_id)
        .order("updated_at", desc=True)
        .execute()
    )
    return {"analyses": [_to_item(r) for r in result.data]}


@router.put("")
async def sync_analyses(
    payload: AnalysesSync,
    user_id: str = Depends(get_current_user),
) -> dict:
    sb = get_supabase()

    rows = [_to_row(a, user_id) for a in payload.analyses]
    incoming_ids = {a.id for a in payload.analyses}

    if rows:
        sb.table("job_analyses").upsert(rows, on_conflict="user_id,client_id").execute()

    existing = sb.table("job_analyses").select("client_id").eq("user_id", user_id).execute()
    stale = [r["client_id"] for r in existing.data if r["client_id"] not in incoming_ids]
    if stale:
        sb.table("job_analyses").delete().eq("user_id", user_id).in_("client_id", stale).execute()

    return {"saved": len(rows), "pruned": len(stale)}
