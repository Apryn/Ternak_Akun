# TERNAK AKUN — Local Windows Development Guide

## Prerequisites (Windows Native — No Docker / No WSL2)

- **Node.js:** >= 20 LTS
- **pnpm:** 12.x
- **PostgreSQL:** 16.x running on `127.0.0.1:5432` with user & database `ternak_akun`
- **Memurai Developer:** 4.1.x running on `127.0.0.1:6379` (`maxmemory-policy: noeviction`)
- **FFmpeg / ffprobe (Optional):** If installed in `PATH`, worker extracts video duration, resolution, and thumbnails; otherwise falls back safely to `FALLBACK_METADATA_ONLY`.

---

## Environment Variables (No Secrets Committed)

Copy `.env.example` to `.env` in the repository root. Never commit `.env`.

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | `development`, `test`, or `production` |
| `DATABASE_URL` | Yes | Local PostgreSQL 16 connection URI (`127.0.0.1:5432`) |
| `REDIS_URL` | Yes | Local Memurai URI (`redis://127.0.0.1:6379`) |
| `APP_URL` / `API_URL` / `API_PORT` | Yes | Local URLs (`3000` web, `4000` API) |
| `CORS_ORIGINS` | Yes | Allowed browser origin (`http://localhost:3000`) |
| `NEXT_PUBLIC_API_URL` | Yes | Public API URL used by Next.js client (`http://localhost:4000`) |
| `JWT_SECRET` | Prod Required | Secret for HS256 JWT signing (>= 32 chars in prod) |
| `ENCRYPTION_KEY` | Prod Required | Key for AES-256-GCM OAuth token encryption (>= 32 chars in prod) |
| `GEMINI_API_KEY` | Optional | Enables live Gemini AI provider; omits to use transparent mock provider |
| `TIKTOK_CLIENT_KEY` / `TIKTOK_CLIENT_SECRET` | Optional | Official TikTok for Developers OAuth credentials (publishing still requires audit) |
| `S3_*` | Optional | S3-compatible object storage credentials (defaults to `local-disk`) |

---

## Running Services Locally

Run in three separate PowerShell terminals:

```powershell
# Terminal 1: NestJS API (http://localhost:4000)
pnpm dev:api

# Terminal 2: BullMQ Worker Runtime (5 queues)
pnpm dev:worker

# Terminal 3: Next.js Web App (http://localhost:3000)
pnpm dev:web
```

---

## Manual TikTok Publishing Workflow

1. Create or AI-generate content in **AI Content Engine** or **Content Library**.
2. Submit content for approval and approve as **Admin / Super Admin**.
3. Schedule the approved post in **Scheduler** (with explicit consent checked).
4. Open **Publishing Queue**, copy the generated export-ready caption & hashtags, download the media from **Media Library**, and publish via the authorized TikTok app.
5. Click **Confirm Manual Publish** in **Publishing Queue** to record the operator confirmation and close the audit trail.
