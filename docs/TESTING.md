# TERNAK AKUN — Testing Guide & Verification Matrix (RC 1.0)

## 1. Unit Tests (Vitest — 14 Files, 31 Tests)
```powershell
node node_modules/vitest/vitest.mjs run
```
Covers: JWT/scrypt/AES-256-GCM/redaction (`packages/config`), RBAC permissions & Zod DTOs (`packages/contracts`), Prisma schema integrity (`packages/database`), 10-capability AI engine & policy heuristics (`packages/ai-engine`), Local storage & FFmpeg engine (`packages/media-engine`), TikTok compliance gate & export package (`packages/platform-adapters`), API health (`apps/api`), BullMQ worker processor (`apps/worker`), and Web navigation (`apps/web`).

## 2. Live Infrastructure Integration Tests
```powershell
# PostgreSQL 16 + tables
node --env-file=.env packages/database/dist/verify-db-live.js

# Memurai 4.1.2 + BullMQ (enqueue, complete, retry, deduplication, graceful shutdown)
node apps/worker/dist/verify-bullmq-live.js
```

## 3. Full 16-Step Live E2E & Performance Benchmark
```powershell
node infrastructure/scripts/verify-rc1-e2e.mjs
```
Spawns live API + live BullMQ Worker against PostgreSQL 16.16 and Memurai 4.1.2, validates all 16 E2E workflow steps including RBAC denials (`403`), idempotency deduplication, manual publishing confirmation, audit logging, session revocation (`401`), and 20-request concurrent API performance benchmark.

## 4. Static Quality Gates
```powershell
node node_modules/eslint/bin/eslint.js .
pnpm build
```
