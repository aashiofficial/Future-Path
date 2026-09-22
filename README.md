# FuturePath — AI Career Copilot

A career-intelligence web app for students and early-career users: resume →
candidate profile → career discovery → skill gaps → learning roadmap → job
match/ATS intelligence → applications tracking.

**Status:** Frontend (Phase 1) + deterministic match engine (Phase 2, frontend)
are built on mock data. The FastAPI backend currently exposes only a health
check; AI, database, and match endpoints arrive feature by feature.

## Stack

- **Frontend:** React 19 + Vite + TypeScript + Tailwind CSS
- **Backend:** Python + FastAPI (backend/)
- **Database / AI:** planned (Supabase/PostgreSQL, LLM API) — not wired yet

## Run the frontend

```bash
npm install
npm run dev        # http://localhost:5173 (or the port Vite picks)
```

The Vite dev server proxies `/api/*` to the backend at `http://localhost:8000`.

## Run the backend

```bash
py -m venv backend/.venv                       # Python 3.13 (Windows: use `py`)
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.txt   # or .venv/bin/pip on macOS/Linux
backend/.venv/Scripts/python.exe -m uvicorn main:app --app-dir backend --port 8000
```

- Health check: `GET http://localhost:8000/api/health` → `{"status":"ok"}`
- Interactive docs (Swagger UI): `http://localhost:8000/docs`

The frontend header shows an API status chip (green = backend reachable).

## Scripts

```bash
npm run build    # typecheck + production build
npm test         # match-engine regression tests (Node's built-in runner)
npm run lint     # oxlint
```

## Structure

```
src/
├── components/        # layout, common, and per-view components
├── context/           # app state (profile, jobs, settings, applications)
├── lib/matchEngine.ts # deterministic match/ATS scoring (pure functions)
├── mock/              # mock data (profile, jobs, roadmap, career, applications)
└── types/             # shared TypeScript types

backend/
├── main.py            # FastAPI app (CORS, routers)
├── routes/            # API route modules (health)
├── schemas/           # Pydantic request/response models
├── models/            # reserved: ORM models (Supabase phase)
├── services/          # reserved: business logic
└── utils/             # config, shared helpers
```