# TikLoad — Full-Stack Netlify Web App

A dark-mode multi-view web application (`TikLoad`) built with zero external runtime dependencies, complete with **Netlify Serverless Functions** (`netlify/functions/api.js`) so the frontend and all `/api/*` backend endpoints deploy together directly from GitHub to Netlify.

## Included Features & APIs (`netlify/functions/api.js`)

All `/api/*` paths are rewritten automatically by `netlify.toml` to `/.netlify/functions/api/:splat`:

- `GET /api/health` & `GET /api/stats` — Live engine health, uptime, total optimizations, and user count.
- `GET /api/me`, `POST /api/auth/email`, `POST /api/logout` — Signed `HttpOnly` cookie session auth.
- `GET /api/discord`, `GET /api/callback`, `GET /api/auth/google/start`, `GET /api/auth/google/callback`, `GET /api/tg/start` — Real OAuth when Netlify environment variables are configured, or built-in demo OAuth fallback when testing.
- `POST /api/authorize` & `POST /api/patch-rtx` — Tier/quota validation and ISO-BMFF (MP4/MOV) container atom optimization (files `<= 4.5 MB` patch directly on the Netlify Function; larger files optimize in-browser after server quota authorization).
- `GET /api/checker/analyze` & `GET /api/checker/best-times` — Live TikTok public `oembed` metadata lookup and upload schedule analyzer.
- `POST /api/chat` — AI assistant (uses `OPENAI_API_KEY` or `GEMINI_API_KEY` if set in Netlify Environment Variables, else built-in support replies).
- `POST /api/admin/login`, `GET /api/admin/users`, `POST /api/admin/tier`, `POST /api/admin/reset-usage`, `POST /api/admin/delete-user` — Admin Dashboard protected by `ADMIN_SECRET` (`tikload-admin` fallback when unset).

## Run Locally (with Live API)

```bash
npm run dev
# Opens http://127.0.0.1:8888 with both static UI and /api/* Netlify Function running
```

## Deploy from GitHub to Netlify

1. Push this repository to GitHub (`main` branch).
2. In Netlify: **Add new site → Import an existing project → GitHub** and select the repo.
3. Build settings:
   - **Build command:** *(leave empty)*
   - **Publish directory:** `.`
   - **Functions directory:** `netlify/functions` (loaded automatically from `netlify.toml`)
4. Optional Environment Variables in **Netlify → Site configuration → Environment variables**:
   - `ADMIN_SECRET` (recommended — replaces default `tikload-admin`)
   - `SESSION_SECRET` (recommended — random secret string for signing cookies)
   - `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (optional free persistent DB across cold starts)
   - `OPENAI_API_KEY` or `GEMINI_API_KEY` (optional generative AI chat)
   - `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TELEGRAM_BOT_USERNAME` (optional real OAuth)
