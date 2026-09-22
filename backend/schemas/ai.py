"""Request/response schemas for the AI completion endpoint.

The frontend sends the schema id, system instructions, and user payload; the
backend runs the provider call server-side (the API key never leaves the
server) and returns the raw model JSON in `data`.
"""
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field


class AICompleteRequest(BaseModel):
    schemaId: Literal["resume_enrichment_v1", "job_insight_v1", "resume_tailoring_v1", "application_copilot_v1"]
    system: str = Field(min_length=1, max_length=20000)
    userPayload: dict[str, Any]
    maxTokens: int = Field(default=2000, ge=1, le=8000)
    temperature: float = Field(default=0.2, ge=0, le=2)
    model: Optional[str] = None


class AICompleteResponse(BaseModel):
    schemaId: str
    model: Optional[str] = None
    data: dict[str, Any]
