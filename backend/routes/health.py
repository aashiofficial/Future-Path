"""Health check endpoint.

GET /api/health → {"status": "ok"}
"""
from fastapi import APIRouter

from schemas.health import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="Service health check")
async def health() -> HealthResponse:
    """Liveness probe used by the frontend and by deployment tooling."""
    return HealthResponse(status="ok")