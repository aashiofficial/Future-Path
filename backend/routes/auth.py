"""Auth API — signup, login, session.

POST /api/auth/signup  — create a new Supabase auth user
POST /api/auth/login   — exchange email+password for a JWT session
GET  /api/auth/me      — verify a session token and return the user
POST /api/auth/logout  — revoke the session server-side (optional)
"""
from typing import Optional
from fastapi import APIRouter, HTTPException, Depends, Header
from pydantic import BaseModel, EmailStr

from routes.profiles import get_current_user
from services.supabase_client import get_supabase_anon

router = APIRouter(prefix="/auth", tags=["auth"])


class SignupRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str = ""


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


@router.post("/signup", status_code=201)
async def signup(req: SignupRequest) -> dict:
    """Create a new auth user. Email confirmation is disabled by default in
    local dev; when enabled, the user must confirm before logging in."""
    sb = get_supabase_anon()

    try:
        result = sb.auth.sign_up({
            "email": req.email,
            "password": req.password,
            "options": {"data": {"full_name": req.full_name}} if req.full_name else None,
        })
    except Exception as exc:  # noqa: BLE001
        detail = str(exc)
        low = detail.lower()
        if "already registered" in low:
            raise HTTPException(status_code=409, detail="Email already registered.") from exc
        if "rate limit" in low:
            raise HTTPException(
                status_code=429,
                detail="Signup rate limit reached. Wait a minute and try again, or disable email confirmation in Supabase (Auth → Providers → Email).",
            ) from exc
        if "invalid" in low and "email" in low:
            raise HTTPException(status_code=400, detail="That email address is not accepted. Try a different one.") from exc
        raise HTTPException(status_code=400, detail=detail) from exc

    user = getattr(result, "user", None)
    session = getattr(result, "session", None)

    if not user:
        raise HTTPException(status_code=502, detail="Signup returned no user.")

    return {
        "user_id": user.id,
        "email": user.email,
        "full_name": _user_meta(user)["full_name"],
        # When email confirmation is ON, session is None until they confirm.
        "session": {
            "access_token": session.access_token,
            "refresh_token": session.refresh_token,
            "expires_at": session.expires_at,
        } if session else None,
        "email_confirmed": session is not None,
    }


@router.post("/login")
async def login(req: LoginRequest) -> dict:
    """Exchange email+password for a JWT session."""
    sb = get_supabase_anon()

    try:
        result = sb.auth.sign_in_with_password({"email": req.email, "password": req.password})
    except Exception as exc:  # noqa: BLE001
        detail = str(exc)
        low = detail.lower()
        if "invalid login" in low or "invalid credentials" in low:
            raise HTTPException(status_code=401, detail="Invalid email or password.") from exc
        if "email not confirmed" in low:
            raise HTTPException(status_code=403, detail="Please confirm your email first.") from exc
        if "rate limit" in low:
            raise HTTPException(status_code=429, detail="Too many attempts. Wait a minute and try again.") from exc
        raise HTTPException(status_code=400, detail=detail) from exc

    session = getattr(result, "session", None)
    user = getattr(result, "user", None)

    if not session or not user:
        raise HTTPException(status_code=502, detail="Login returned no session.")

    return {
        "user_id": user.id,
        "email": user.email,
        "full_name": _user_meta(user)["full_name"],
        "access_token": session.access_token,
        "refresh_token": session.refresh_token,
        "expires_at": session.expires_at,
    }


def _user_meta(user) -> dict:
    """Best-effort extraction of signup metadata (full name)."""
    meta = getattr(user, "user_metadata", None) or {}
    return {"full_name": meta.get("full_name") or ""}


@router.get("/me")
async def me(
    user_id: str = Depends(get_current_user),
    authorization: Optional[str] = Header(None),
) -> dict:
    """Verify a session token; returns the user id and profile seed data."""
    sb = get_supabase_anon()
    full_name = ""
    email = ""
    try:
        token = (authorization or "").replace("Bearer ", "")
        response = sb.auth.get_user(token)
        if response and response.user:
            full_name = _user_meta(response.user)["full_name"]
            email = response.user.email or ""
    except Exception:  # noqa: BLE001
        pass
    return {"user_id": user_id, "email": email, "full_name": full_name}
