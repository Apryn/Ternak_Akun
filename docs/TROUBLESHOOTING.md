# TERNAK AKUN — Troubleshooting (Windows Native)

### 1. Prisma says `Environment variable not found: DATABASE_URL`
Run Prisma CLI from the repo root with Node's `--env-file=.env`:
```powershell
node --env-file=.env packages/database/node_modules/prisma/build/index.js migrate deploy --schema=packages/database/prisma/schema.prisma
```

### 2. Memurai or PostgreSQL connection refused
Verify Windows services and ports:
```powershell
Get-Service *postgres*, *memurai*
Test-NetConnection 127.0.0.1 -Port 5432
Test-NetConnection 127.0.0.1 -Port 6379
```

### 3. `Media Library` shows `FFmpeg: FALLBACK_METADATA_ONLY`
FFmpeg/ffprobe binaries are not installed in Windows `PATH`. Upload, SHA-256 verification, and media management still work normally. To enable real video duration/resolution inspection and thumbnail generation, install FFmpeg (`winget install Gyan.FFmpeg`) and restart the worker.

### 4. `AI Content Engine` shows `MOCK PROVIDER`
`GEMINI_API_KEY` is not configured in local `.env`. Set `GEMINI_API_KEY` in `.env` and restart API + Worker to switch to live Gemini 2.0 Flash.

### 5. `Publishing Queue` uses `MANUAL_WORKFLOW` instead of automated TikTok posting
Expected behavior until official TikTok for Developers credentials (`TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`) and official Content Posting API audit approval are completed for AAR Group.
