# Deploying FuturePath

One **Vercel** project (Services beta) runs both services on a single domain:
the Vite frontend at `/` and the FastAPI backend at `/api/*` — same-origin, no
CORS needed, no second host to wire up. Supabase (database + auth) is already
live and external.

> The `services` config in `vercel.json` (repo root) is what makes this work.
> It replaces the older two-host setup (Vercel + Render); if you prefer Render
> for the backend, see the fallback at the bottom.

---

## 1. Import on Vercel

1. Go to [vercel.com](https://vercel.com) → **Add New → Project** → import `Future-Path`.
2. The multi-service prompt should now disappear — `vercel.json` defines two services:
   - `web` — Vite app (repo root, auto-detected)
   - `api` — FastAPI from `backend/` (entrypoint `main:app`)
3. Project name: `future-path`. Leave Root Directory as `./`.
4. **Before clicking Deploy**, add environment variables (Project → Settings →
   Environment Variables, apply to Production):

| Key | Value | Used by |
|-----|-------|---------|
| `AI_PROVIDER` | `nvidia` | api |
| `NVIDIA_API_KEY` | your `nvapi-...` key from [build.nvidia.com](https://build.nvidia.com) | api |
| `SUPABASE_URL` | `https://kqoqbclhbmrczuxzwrnz.supabase.co` | api |
| `SUPABASE_ANON_KEY` | your anon key | api |
| `SUPABASE_SERVICE_KEY` | your service-role key | api |
| `VITE_AI_PROVIDER` | `backend` (optional — it's the default) | web (build time) |

Notes:
- `SUPABASE_SERVICE_ROLE_KEY` is accepted as an alias for
  `SUPABASE_SERVICE_KEY`, so either name works.
- `CORS_ORIGINS` is **not needed** — the browser calls `/api` on the same
  origin, so no cross-origin requests occur.
- `VITE_*` variables are baked into the frontend bundle at build time; add
  them before the first deploy (or redeploy after adding).

5. Deploy.

---

## 2. Verify

- `https://<your-app>.vercel.app` loads the login screen
- `https://<your-app>.vercel.app/api/health` returns JSON (`{"status": "ok", ...}`)
- Log in → Profile loads from Supabase
- Upload a resume → profile fills → refresh → still there (cloud round-trip)
- Analyze a job → AI insight appears (via NVIDIA through the backend). Without
  `NVIDIA_API_KEY` the app still works and shows "AI Unavailable —
  Deterministic Analysis".

## 3. Local development is unchanged

Vite still proxies `/api` to `localhost:8000`; the `services` config in
`vercel.json` only affects Vercel deploys.

## 4. Beta caveat + fallback

Vercel Services is in **public beta**. If the import still complains or the
`api` service fails to build, switch back to the two-host setup:

1. Import only the Vite app as a standalone project (Root Directory `./`,
   the multi-app screen offers standalone imports).
2. Host the backend on **Render**: New Web Service from this repo, root
   directory `backend`, runtime Python 3, build `pip install -r requirements.txt`,
   start `uvicorn main:app --host 0.0.0.0 --port $PORT`, plus the same env
   vars as above **and** `CORS_ORIGINS=["https://<your-app>.vercel.app"]`.
   Free tier sleeps after 15 min of inactivity.
3. Replace `vercel.json` with a rewrite to the Render URL:
   `{ "rewrites": [{ "source": "/api/(.*)", "destination": "https://<render-url>/api/$1" }] }`
