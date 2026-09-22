"""Supabase client — the secure boundary for all database operations.

The browser never sees the service role key; all DB calls go through
these backend endpoints.
"""
from functools import lru_cache

from supabase import create_client, Client
from utils.config import get_settings


@lru_cache
def get_supabase() -> Client:
    """Return a cached Supabase client using the service role key."""
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_key:
        raise RuntimeError(
            "Supabase is not configured. Set SUPABASE_URL and "
            "SUPABASE_SERVICE_KEY in backend/.env"
        )
    return create_client(settings.supabase_url, settings.supabase_service_key)


@lru_cache
def get_supabase_anon() -> Client:
    """Return a cached Supabase client using the anon key (for auth operations)."""
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_anon_key:
        raise RuntimeError(
            "Supabase is not configured. Set SUPABASE_URL and "
            "SUPABASE_ANON_KEY in backend/.env"
        )
    return create_client(settings.supabase_url, settings.supabase_anon_key)
