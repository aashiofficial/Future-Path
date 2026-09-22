"""AI completion endpoint — the secure boundary for LLM calls.

POST /api/ai/complete
The frontend posts { schemaId, system, userPayload, ... }; the backend runs
the provider call server-side (key never leaves the server) and returns the
model's JSON in `data`. The frontend validates the shape again on receipt.

GET /api/ai/health
Safe availability snapshot (spec §4): distinguishes AI configured /
unavailable. Never includes secrets.
"""
from fastapi import APIRouter, HTTPException

from schemas.ai import AICompleteRequest, AICompleteResponse
from schemas.health import AIHealthResponse
from services.ai_provider import AIProviderError, provider_status, run_completion

router = APIRouter(prefix="/ai", tags=["ai"])


@router.get("/health", response_model=AIHealthResponse, summary="AI provider availability")
async def ai_health() -> AIHealthResponse:
    status = provider_status()
    return AIHealthResponse(**status)


@router.post("/complete", response_model=AICompleteResponse)
async def ai_complete(req: AICompleteRequest) -> AICompleteResponse:
    try:
        data = run_completion(
            schema_id=req.schemaId,
            system=req.system,
            user_payload=req.userPayload,
            max_tokens=req.maxTokens,
            temperature=req.temperature,
            model=req.model,
        )
    except AIProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001 — surface as bad gateway
        raise HTTPException(status_code=502, detail=f"AI completion failed: {exc}") from exc

    return AICompleteResponse(schemaId=req.schemaId, data=data)
