"""Unit tests for the AI provider service (no network, no real keys).

Covers: configuration validation, request size limits, safe error messages,
mock-provider behavior, and the /api/ai/health status snapshot.

Run: py -3 -m pytest backend/tests -q   (or python -m unittest discover)
"""
import os
import sys
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from services.ai_provider import (  # noqa: E402
    AIProviderError,
    MAX_PAYLOAD_CHARS,
    MAX_SYSTEM_CHARS,
    provider_status,
    run_completion,
)
from utils.config import get_settings  # noqa: E402

SCHEMA = "resume_enrichment_v1"
SYSTEM_WITH_CONTRACT = "You are an enrichment assistant.\nANTI-FABRICATION CONTRACT: never invent."
SYSTEM_WITHOUT_CONTRACT = "You are an enrichment assistant."


@pytest.fixture(autouse=True)
def isolated_settings(monkeypatch):
    """Reset the lru_cache'd settings around each test and isolate env."""
    get_settings.cache_clear()
    monkeypatch.delenv("AI_PROVIDER", raising=False)
    monkeypatch.delenv("AI_MODEL", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    yield
    get_settings.cache_clear()


def set_env(monkeypatch, **kwargs):
    """Set process env vars via monkeypatch (auto-restored after each test)."""
    for k, v in kwargs.items():
        monkeypatch.setenv(k, v)


# ------------------------------------------------------------------ #
# Provider status / configuration (spec §4)                          #
# ------------------------------------------------------------------ #

def test_status_mock_is_configured(monkeypatch):
    set_env(monkeypatch, AI_PROVIDER="mock")
    status = provider_status()
    assert status["configured"] is True
    assert status["provider"] == "mock"
    assert status["reason"] is None


def test_status_openai_without_key_reports_unavailable_with_env_var_name(monkeypatch):
    set_env(monkeypatch, AI_PROVIDER="openai")
    status = provider_status()
    assert status["configured"] is False
    assert status["provider"] == "openai"
    assert status["reason"] == "OPENAI_API_KEY is not set"
    # Reason names the env var, never a value.
    assert "sk-" not in (status["reason"] or "")


def test_status_anthropic_without_key_reports_unavailable(monkeypatch):
    set_env(monkeypatch, AI_PROVIDER="anthropic")
    status = provider_status()
    assert status["configured"] is False
    assert status["reason"] == "ANTHROPIC_API_KEY is not set"


def test_status_openai_with_key_is_configured(monkeypatch):
    set_env(monkeypatch, AI_PROVIDER="openai", OPENAI_API_KEY="test-key-123")
    status = provider_status()
    assert status["configured"] is True
    # The key value itself must never appear anywhere in the status payload.
    assert "test-key-123" not in str(status)


def test_status_unsupported_provider(monkeypatch):
    set_env(monkeypatch, AI_PROVIDER="gemini")
    status = provider_status()
    assert status["configured"] is False
    assert "unsupported" in status["reason"]


# ------------------------------------------------------------------ #
# Request validation (spec §10, §11)                                 #
# ------------------------------------------------------------------ #

def test_rejects_unknown_schema_id():
    with pytest.raises(AIProviderError, match="Unknown schemaId"):
        run_completion("made_up_schema", SYSTEM_WITH_CONTRACT, {})


def test_accepts_tailoring_schema_id(monkeypatch):
    """resume_tailoring_v1 is allowlisted for the tailoring feature."""
    set_env(monkeypatch, AI_PROVIDER="mock")
    data = run_completion("resume_tailoring_v1", SYSTEM_WITH_CONTRACT, {"candidateEvidence": {}})
    assert data["echo"] is True
    assert data["schemaId"] == "resume_tailoring_v1"


def test_accepts_application_copilot_schema_id(monkeypatch):
    """application_copilot_v1 is allowlisted for the application copilot."""
    set_env(monkeypatch, AI_PROVIDER="mock")
    data = run_completion("application_copilot_v1", SYSTEM_WITH_CONTRACT, {"candidateEvidence": {}, "questions": []})
    assert data["echo"] is True
    assert data["schemaId"] == "application_copilot_v1"


def test_rejects_system_without_anti_fabrication_contract():
    with pytest.raises(AIProviderError, match="anti-fabrication"):
        run_completion(SCHEMA, SYSTEM_WITHOUT_CONTRACT, {})


def test_rejects_oversized_system_prompt():
    big = SYSTEM_WITH_CONTRACT + "x" * (MAX_SYSTEM_CHARS + 1)
    with pytest.raises(AIProviderError, match="size limit"):
        run_completion(SCHEMA, big, {})


def test_rejects_oversized_payload():
    big_payload = {"text": "y" * (MAX_PAYLOAD_CHARS + 1)}
    with pytest.raises(AIProviderError, match="size limit"):
        run_completion(SCHEMA, SYSTEM_WITH_CONTRACT, big_payload)


def test_rejects_out_of_range_max_tokens():
    with pytest.raises(AIProviderError, match="maxTokens"):
        run_completion(SCHEMA, SYSTEM_WITH_CONTRACT, {}, max_tokens=0)
    with pytest.raises(AIProviderError, match="maxTokens"):
        run_completion(SCHEMA, SYSTEM_WITH_CONTRACT, {}, max_tokens=9999)


# ------------------------------------------------------------------ #
# Mock provider path (dev/test default)                              #
# ------------------------------------------------------------------ #

def test_mock_provider_returns_echo_payload(monkeypatch):
    set_env(monkeypatch, AI_PROVIDER="mock")
    data = run_completion(SCHEMA, SYSTEM_WITH_CONTRACT, {"resumeText": "hi"})
    assert data["echo"] is True
    assert data["schemaId"] == SCHEMA
    assert "resumeText" in data["receivedKeys"]


# ------------------------------------------------------------------ #
# Fallback classes (spec §8) — real provider configured but failing   #
# ------------------------------------------------------------------ #

def test_provider_error_when_real_provider_key_missing(monkeypatch):
    set_env(monkeypatch, AI_PROVIDER="openai")  # no key
    with pytest.raises(AIProviderError, match="matching API key"):
        run_completion(SCHEMA, SYSTEM_WITH_CONTRACT, {"resumeText": "hi"})


def test_unsupported_provider_raises_clean_error(monkeypatch):
    set_env(monkeypatch, AI_PROVIDER="bedrock")
    with pytest.raises(AIProviderError, match="Unsupported AI_PROVIDER"):
        run_completion(SCHEMA, SYSTEM_WITH_CONTRACT, {"resumeText": "hi"})
