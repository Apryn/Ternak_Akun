# Sprint Roadmap (Sprint 0 – Sprint 8) — TERNAK AKUN

## Sprint 0 — Foundation & Infrastructure (Current)
- **Scope:** Monorepo, validated env config, PostgreSQL + Prisma schema & migration, NestJS health API + OpenAPI, BullMQ 5-queue worker foundation, Next.js dark SaaS shell, shared Zod contracts, mock AI/media/platform abstractions, security foundation, documentation, automated tests.
- **Dependencies:** None.
- **Acceptance:** All workspaces install, typecheck, lint, test, and build cleanly; DB/Redis/Worker/API/Web verified.

## Sprint 1 — Authentication, RBAC & Account Registry
- **Scope:** JWT auth, scrypt password login, RBAC guards (`SUPER_ADMIN`..`VIEWER`), Niche & ContentPillar CRUD, SocialAccount registry (5–20 accounts), AuditLog integration, Settings & Accounts UI.
- **Dependencies:** Sprint 0 approved.

## Sprint 2 — AI Content Engine (Gemini Integration)
- **Scope:** Real Gemini provider implementing `AiContentProvider`, prompt templates, topic/script/caption/review jobs on `ai-generation` queue, cost/rate limiting, AI Content Engine UI.
- **Dependencies:** Sprint 1, `GEMINI_API_KEY`.

## Sprint 3 — Media Engine & S3 Object Storage
- **Scope:** Real FFmpeg template renderer, subtitle generator, media validator, S3-compatible storage adapter (`media-processing` queue), Content Library UI with video preview.
- **Dependencies:** Sprint 2, S3 bucket credentials, FFmpeg runtime.

## Sprint 4 — Quality Control & Content Workflow
- **Scope:** Human-in-the-loop review (`QC_PENDING` -> `APPROVED` / `REJECTED`), revision notes, policy check summaries, bulk approval tools.
- **Dependencies:** Sprint 3.

## Sprint 5 — Content Scheduler & Multi-Account Cadence
- **Scope:** Per-account posting windows, timezone handling, anti-collision scheduling rules, `content-scheduling` queue dispatcher, Scheduler calendar UI.
- **Dependencies:** Sprint 4.

## Sprint 6 — Compliant TikTok Platform Adapter & Publishing Queue
- **Scope:** Official TikTok OAuth flow with AES-256-GCM encrypted token storage, eligibility verification (`NOT_CONNECTED` -> `CONNECTED` -> `PUBLISHING_ELIGIBLE`), Upload/Direct Post API integration (strictly gated on audit approval & user consent), Publishing Queue UI.
- **Dependencies:** Sprint 5, approved TikTok Developer App credentials.

## Sprint 7 — Analytics Sync & Account Health Monitoring
- **Scope:** `analytics-sync` scheduled worker, post/account metrics ingestion, token health & failure alerts, Analytics & Account Health dashboards.
- **Dependencies:** Sprint 6.

## Sprint 8 — VPS Production Hardening & Observability
- **Scope:** Production Dockerfiles, reverse proxy TLS, automated DB backups, centralized monitoring, load verification for 20 concurrent accounts.
- **Dependencies:** Sprint 7 and explicit deployment approval.
