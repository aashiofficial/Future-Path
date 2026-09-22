"""Schemas for the health endpoints."""
from typing import Optional

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str


class AIHealthResponse(BaseModel):
    """Safe AI provider availability snapshot — never contains secrets."""

    configured: bool
    provider: str
    model: Optional[str] = None
    reason: Optional[str] = None