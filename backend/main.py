"""FuturePath AI Career Copilot — FastAPI backend.

Phase: application shell only. This serves API routes (currently just the
health check); AI, database, and match-engine endpoints are added feature by
feature in later phases. Business logic lives in `services/`, request/response
shapes in `schemas/`, and future ORM models in `models/`.
"""
from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routes.health import router as health_router
from routes.ai import router as ai_router
from routes.profiles import router as profiles_router
from routes.auth import router as auth_router
from routes.applications import router as applications_router
from routes.analyses import router as analyses_router
from utils.config import get_settings

# Surface app-level logs (e.g. futurepath.ai diagnostics: latency, sizes —
# never keys or prompt content).
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup hooks (e.g. DB connection pools, caches) go here in later phases.
    yield
    # Shutdown hooks (e.g. closing pools) go here.


settings = get_settings()

app = FastAPI(
    title="FuturePath AI Career Copilot API",
    version="0.1.0",
    description=(
        "Backend for the AI Career Copilot: candidate profiles, career discovery, "
        "match intelligence, and application tracking. Exposes health and the "
        "AI completion secure boundary (/api/ai/complete)."
    ),
    lifespan=lifespan,
)

# The Vite dev server proxies /api to this backend in development; CORS is
# still configured so the app also works when calling the API directly.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router, prefix="/api")
app.include_router(ai_router, prefix="/api")
app.include_router(profiles_router, prefix="/api")
app.include_router(auth_router, prefix="/api")
app.include_router(applications_router, prefix="/api")
app.include_router(analyses_router, prefix="/api")


@app.get("/")
async def root() -> dict:
    return {"service": "futurepath-api", "docs": "/docs", "health": "/api/health"}