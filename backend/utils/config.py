"""Application settings.

Values come from environment variables (see .env.example). No secrets are
hardcoded — credentials for Supabase/LLM providers arrive in later phases.
"""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "futurepath-api"
    app_env: str = "development"

    # Comma-separated list of allowed CORS origins.
    cors_origins: list[str] = ["http://localhost:5173", "http://localhost:5199"]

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
    supabase_service_key: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()