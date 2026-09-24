# Deploying FuturePath

Two free-tier services: **Vercel** (frontend) + **Render** (backend API).
Supabase (database + auth) is already live.

---

## 1. Backend — Render

1. Go to [render.com](https://render.com) → **New → Web Service**
2. Connect your GitHub repo `aashiofficial/Future-Path`
3. Settings:

| Setting | Value |
|---------|-------|
| Root directory | `backend` |
| Runtime | Python 3 |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |

4. Add environment variables (Render → Environment):

| Key | Value |
|-----|-------|
| `AI_PROVIDER` | `nvidia` |
| `NVIDIA_API_KEY` | your `nvapi-...` key |
| `SUPABASE_URL` | `https://kqoqbclhbmrczuxzwrnz.supabase.co` |
| `SUPABASE_ANON_KEY` | your anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | your service-role key |
| `CORS_ORIGINS` | `["https://<your-app>.vercel.app"]` |

5. Deploy. Note the service URL, e.g. `https://futurepath-api.onrender.com`.

> Free tier: the service sleeps after 15 min of inactivity; the first request
> afterwards takes ~30–60 s. Upgrade to remove this.

---

## 2. Frontend — Vercel

1. Go to [vercel.com](https://vercel.com) → **Add New → Project** → import `Future-Path`
2. Framework preset: **Vite** (build command `npm run build`, output `dist` — auto-detected)
3. Environment variable:

| Key | Value |
|-----|-------|
| `VITE_AI_PROVIDER` | `backend` |

4. Deploy.

`vercel.json` in the repo root already rewrites `/api/*` to the Render
backend — update the destination host inside it if your Render URL differs.

---

## 3. Verify

- `https://<your-app>.vercel.app` loads the login screen
- Log in → Profile loads from Supabase
- Upload a resume → profile fills → refresh → still there (cloud round-trip)
- Analyze a job → AI insight appears (via NVIDIA through the backend)

## 4. Local development is unchanged

Vite still proxies `/api` to `localhost:8000`; `vercel.json` only affects
production deploys.
