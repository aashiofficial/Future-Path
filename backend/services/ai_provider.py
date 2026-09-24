"""Server-side AI provider service — the secure boundary.

Holds the LLM API key (from env) and performs provider calls. The browser
never sees credentials; the frontend talks to /api/ai/complete which returns
validated-then-passed-through JSON.

Providers:
  - "mock"      : deterministic echo provider (tests / no-key dev)
  - "openai"    : OpenAI chat-completions with JSON response format
  - "anthropic"  : Anthropic messages API with JSON instruction
  - "nvidia"     : NVIDIA NIM (OpenAI-compatible endpoint)

No provider is hardcoded in the app; selection is via AI_PROVIDER env.
"""
from __future__ import annotations

import json
import logging
import re
import time
import uuid
from typing import Any, Optional

import httpx
from utils.config import get_settings

logger = logging.getLogger("futurepath.ai")

# Schema ids accepted from the frontend. The backend enforces that the system
# prompt actually contains the anti-fabrication contract before dispatching.
ALLOWED_SCHEMA_IDS = {"resume_enrichment_v1", "job_insight_v1", "resume_tailoring_v1", "application_copilot_v1"}

ANTI_FABRICATION_MARKER = "ANTI-FABRICATION CONTRACT"

# Low temperature ceiling: enrichment must be near-deterministic.
MAX_TEMPERATURE = 0.3

# --- Defensive cost-control boundaries (spec §11) ---
MAX_SYSTEM_CHARS = 20_000       # system prompt size ceiling
MAX_PAYLOAD_CHARS = 120_000     # serialized userPayload ceiling (~30k tokens)
PROVIDER_TIMEOUT_S = 60.0       # per-request timeout


# --- Response cache -------------------------------------------------------
# Enrichment calls are near-deterministic (temperature <= 0.3), so identical
# (schema, prompts) pairs are served from a small in-process LRU for 30 min.
# Keyed by SHA-256 of the full request; never cached across provider/model
# changes. Cache lives in-process only — no PII is persisted to disk.
CACHE_TTL_S = 30 * 60
CACHE_MAX_ENTRIES = 128
_response_cache: dict[str, tuple[float, dict[str, Any]]] = {}


def _cache_key(schema_id: str, system: str, user_payload: dict[str, Any], model: Optional[str], max_tokens: int) -> str:
    import hashlib
    settings = _settings()
    raw = json.dumps(
        {
            "provider": settings.ai_provider,
            "model": model or settings.ai_model,
            "schema": schema_id,
            "system": system,
            "payload": user_payload,
            "max_tokens": max_tokens,
        },
        sort_keys=True,
    )
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def cache_get(key: str) -> Optional[dict[str, Any]]:
    entry = _response_cache.get(key)
    if not entry:
        return None
    ts, data = entry
    if time.monotonic() - ts > CACHE_TTL_S:
        _response_cache.pop(key, None)
        return None
    # LRU touch
    _response_cache[key] = entry
    return data


def cache_put(key: str, data: dict[str, Any]) -> None:
    if len(_response_cache) >= CACHE_MAX_ENTRIES:
        # Evict the oldest entry.
        oldest = min(_response_cache.items(), key=lambda kv: kv[1][0])[0]
        _response_cache.pop(oldest, None)
    _response_cache[key] = (time.monotonic(), data)


def clear_cache() -> None:
    _response_cache.clear()


class AIProviderError(Exception):
    """Raised when the provider call fails or is misconfigured.

    Message safety: the exception text is surfaced to the browser via the
    HTTP 502 detail, so it must NEVER contain API keys or full request/response
    bodies. Construct with `safe=True` semantics — messages name the failure
    class and status codes only.
    """


def provider_status() -> dict[str, Any]:
    """Safe provider availability snapshot (never includes secrets)."""
    s = get_settings()
    provider = s.ai_provider
    if provider == "mock":
        configured, reason = True, None
    elif provider in ("openai", "anthropic", "nvidia"):
        key_map = {
            "openai": ("OPENAI_API_KEY", s.openai_api_key),
            "anthropic": ("ANTHROPIC_API_KEY", s.anthropic_api_key),
            "nvidia": ("NVIDIA_API_KEY", s.nvidia_api_key),
        }
        env_name, key = key_map[provider]
        configured, reason = bool(key), (None if key else f"{env_name} is not set")
    else:
        configured, reason = False, f"unsupported AI_PROVIDER '{provider}'"
    return {
        "configured": configured,
        "provider": provider,
        "model": s.ai_model or None,
        "reason": reason,
    }


def _validate_request_size(system: str, user_payload: dict[str, Any], max_tokens: int) -> None:
    """Cost-control boundary: reject oversized prompts before any provider call."""
    if len(system) > MAX_SYSTEM_CHARS:
        raise AIProviderError("System prompt exceeds the size limit.")
    payload_chars = len(json.dumps(user_payload))
    if payload_chars > MAX_PAYLOAD_CHARS:
        raise AIProviderError("Request payload exceeds the size limit.")
    if max_tokens < 1 or max_tokens > 8000:
        raise AIProviderError("maxTokens out of the allowed range.")


def _settings():
    return get_settings()


def _extract_json(text: str) -> dict[str, Any]:
    """Extract the first JSON object from a model response (fences, prose)."""
    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    candidate = fenced.group(1) if fenced else text
    start = candidate.find("{")
    end = candidate.rfind("}")
    if start == -1 or end <= start:
        raise AIProviderError("Model returned no JSON object.")
    return json.loads(candidate[start : end + 1])


def _build_payload(schema_id: str, system: str, user_payload: dict[str, Any], model: Optional[str], max_tokens: int, temperature: float) -> tuple[str, str]:
    """Return (url, body) for the configured provider."""
    settings = _settings()
    provider = settings.ai_provider

    if provider == "openai":
        url = "https://api.openai.com/v1/chat/completions"
        body = {
            "model": model or settings.ai_model or "gpt-4o-mini",
            "temperature": temperature,
            "max_tokens": max_tokens,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": json.dumps(user_payload)},
            ],
        }
        return url, json.dumps(body)

    if provider == "nvidia":
        url = "https://integrate.api.nvidia.com/v1/chat/completions"
        body = {
            "model": model or settings.ai_model or "meta/llama-3.2-11b-vision-instruct",
            "temperature": temperature,
            "max_tokens": max_tokens,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": json.dumps(user_payload)},
            ],
        }
        return url, json.dumps(body)

    if provider == "anthropic":
        url = "https://api.anthropic.com/v1/messages"
        body = {
            "model": model or settings.ai_model or "claude-sonnet-4-20250514",
            "max_tokens": max_tokens,
            "temperature": temperature,
            "system": system,
            "messages": [
                {"role": "user", "content": json.dumps(user_payload)},
            ],
        }
        return url, json.dumps(body)

    raise AIProviderError(f"Unsupported AI_PROVIDER '{provider}'.")


def _provider_key() -> str:
    settings = _settings()
    provider = settings.ai_provider
    key = {
        "openai": settings.openai_api_key,
        "anthropic": settings.anthropic_api_key,
        "nvidia": settings.nvidia_api_key,
    }.get(provider)
    if not key:
        raise AIProviderError(
            f"AI_PROVIDER is '{provider}' but the matching API key env var is empty."
        )
    return key


def run_completion(
    schema_id: str,
    system: str,
    user_payload: dict[str, Any],
    max_tokens: int = 2000,
    temperature: float = 0.2,
    model: Optional[str] = None,
) -> dict[str, Any]:
    """Run one structured completion through the configured provider."""
    if schema_id not in ALLOWED_SCHEMA_IDS:
        raise AIProviderError(f"Unknown schemaId '{schema_id}'.")

    if ANTI_FABRICATION_MARKER not in system:
        # The prompt contract is mandatory for every enrichment call.
        raise AIProviderError("System prompt is missing the anti-fabrication contract.")

    _validate_request_size(system, user_payload, max_tokens)

    settings = _settings()

    # Serve identical enrichment requests from the cache (30 min TTL).
    key = _cache_key(schema_id, system, user_payload, model, max_tokens)
    cached = cache_get(key)
    if cached is not None:
        logger.info("AI completion served from cache: schema=%s", schema_id)
        return cached

    started = time.monotonic()

    if settings.ai_provider == "mock":
        return {
            "echo": True,
            "schemaId": schema_id,
            "receivedKeys": sorted(user_payload.keys()),
            "requestId": uuid.uuid4().hex[:8],
        }

    temperature = min(temperature, MAX_TEMPERATURE)
    url, body = _build_payload(schema_id, system, user_payload, model, max_tokens, temperature)
    headers = {
        "Content-Type": "application/json",
    }
    if settings.ai_provider in ("openai", "nvidia"):
        headers["Authorization"] = f"Bearer {_provider_key()}"
    elif settings.ai_provider == "anthropic":
        headers["x-api-key"] = _provider_key()
        headers["anthropic-version"] = "2023-06-01"

    try:
        response = httpx.post(url, content=body, headers=headers, timeout=PROVIDER_TIMEOUT_S)
    except httpx.HTTPError as exc:
        # Never include exception text — it can embed header/URL fragments.
        logger.warning("AI provider transport error after %.0fms", (time.monotonic() - started) * 1000)
        raise AIProviderError("Provider transport error (network/timeout).") from exc

    latency_ms = int((time.monotonic() - started) * 1000)

    if response.status_code >= 400:
        # Status code only — never the response body (may echo account data).
        logger.warning("AI provider HTTP %s in %dms", response.status_code, latency_ms)
        raise AIProviderError(f"Provider request failed with HTTP {response.status_code}.")

    try:
        payload = response.json()
    except ValueError as exc:
        logger.warning("AI provider returned non-JSON in %dms", latency_ms)
        raise AIProviderError("Provider returned a non-JSON response.") from exc

    if settings.ai_provider in ("openai", "nvidia"):
        content = payload.get("choices", [{}])[0].get("message", {}).get("content")
    else:  # anthropic
        content_blocks = payload.get("content") or []
        content = next((b.get("text") for b in content_blocks if b.get("type") == "text"), None)

    if not isinstance(content, str) or not content.strip():
        raise AIProviderError("Provider returned empty content.")

    try:
        data = _extract_json(content)
    except AIProviderError:
        logger.warning("AI provider response had no usable JSON (%dms)", latency_ms)
        raise
    except ValueError:
        logger.warning("AI provider JSON was malformed (%dms)", latency_ms)
        raise AIProviderError("Provider returned malformed JSON.")

    # Observability (spec §9): latency + sizes only — no keys, no prompt text,
    # no response content.
    logger.info(
        "AI completion ok: provider=%s schema=%s latency=%dms prompt_chars=%d",
        settings.ai_provider,
        schema_id,
        latency_ms,
        len(system) + len(json.dumps(user_payload)),
    )
    cache_put(key, data)
    return data
