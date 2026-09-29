"""Application settings.

Values come from environment variables (see .env.example). No secrets are
hardcoded — credentials for Supabase/LLM providers arrive in later phases.
"""
import json
from functools import lru_cache
from typing import Annotated

from pydantic import AliasChoices, BeforeValidator, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


def _parse_origin_list(value: object) -> object:
    """Normalize CORS_ORIGINS from JSON-array, comma-separated, or list form.

    Render/Vercel dashboards commonly store the value as a JSON array string
    ('["https://app.vercel.app"]'); a comma-separated string and a single bare
    origin also work, so either dashboard convention deploys unchanged.
    """
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return []
        if text.startswith("["):
            try:
                parsed = json.loads(text)
            except json.JSONDecodeError:
                parsed = None
            if isinstance(parsed, list):
                return [str(origin).strip() for origin in parsed if str(origin).strip()]
        return [origin.strip() for origin in text.split(",") if origin.strip()]
    if isinstance(value, (list, tuple)):
        return [str(origin).strip() for origin in value if str(origin).strip()]
    return value


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "futurepath-api"
    app_env: str = "development"

    # Allowed CORS origins (see _parse_origin_list for accepted formats).
    cors_origins: Annotated[list[str], BeforeValidator(_parse_origin_list)] = [
        "http://localhost:5173",
        "http://localhost:5199",
    ]

    # --- AI enrichment (secure boundary; keys NEVER reach the browser) ---
    # "mock" | "openai" | "anthropic" | "nvidia"
    ai_provider: str = "mock"
    ai_model: str = ""
    openai_api_key: str = ""
    anthropic_api_key: str = ""
    nvidia_api_key: str = ""

    # --- Supabase ---
    supabase_url: str = ""
    supabase_anon_key: str = ""
    # Service-role key. Accepts SUPABASE_SERVICE_KEY (canonical) or the common
    # SUPABASE_SERVICE_ROLE_KEY alias (used in DEPLOY.md and Supabase docs).
    supabase_service_key: str = Field(
        default="",
        validation_alias=AliasChoices("supabase_service_key", "supabase_service_role_key"),
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
