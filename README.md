# TERNAK AKUN — MVP Release Candidate 1.0

**Owner:** Internal AAR Group  
**Target Scale:** 5–20 Internal TikTok Accounts  
**Architecture:** TypeScript Strict Modular Monolith + BullMQ Background Workers (Windows Native Local Dev)

---

## Overview

Ternak Akun is AAR Group's centralized internal platform for managing multiple TikTok accounts, defining niches and content strategies, generating AI-assisted content, managing media assets, scheduling content in `Asia/Jakarta` (WIB), coordinating compliant publishing workflows, and tracking source-tagged analytics and account health.

> **Compliance Notice:** Automated TikTok publishing is strictly gated behind official TikTok for Developers OAuth & Content Posting API audit approval. Until official credentials and audit approval are granted, real publishing remains disabled and the platform operates transparently in `MANUAL_WORKFLOW` mode with export-ready content packages and full audit trails. The platform never stores TikTok passwords, never scrapes, and never claims shadowban detection or ban immunity.

---

## Feature Matrix (RC 1.0)

| Domain | Status | Notes |
|---|---|---|
| Authentication, Sessions & RBAC (`SUPER_ADMIN`, `ADMIN`, `OPERATOR`, `VIEWER`) | **READY** | scrypt hashing, HS256 JWT, PostgreSQL session revocation |
| Dashboard & Account Management (5–20 accounts) | **READY** | Search, filter, sort, pagination, soft archive, bulk actions |
| Niche, Content Pillar & Content Strategy | **READY** | Account-level strategies, reusable templates, relationship map |
| AI Content Engine (10 capabilities) | **READY (MOCK / GEMINI)** | Uses `GeminiAiContentProvider` if `GEMINI_API_KEY` is set; otherwise transparent `MockAiContentProvider` (`isMock: true`) |
| Content CMS & Calendar (`Asia/Jakarta`) | **READY** | Editor, revisions, variations, duplicate warning, approval workflow, Daily/Weekly/Monthly calendar |
| Media Library & Video Engine | **READY (FALLBACK)** | Multipart upload, MIME/size/SHA-256 checks, local disk adapter; FFmpeg runs in worker with `FALLBACK_METADATA_ONLY` when binary absent |
| TikTok Platform Adapter & Publishing Queue | **MANUAL MODE** | Strict eligibility gate, idempotency keys, export-ready packages, operator manual publish confirmation |
| Analytics & Account Health | **READY** | Source-tagged (`OFFICIAL_API`, `MANUAL_ENTRY`, `INTERNAL_APP`), honest health diagnostics |
| Audit Trail, Notifications & Settings | **READY** | Immutable audit log with secret redaction, in-app notifications, preferences, system settings |

---

## Quick Start (Windows Native — No Docker)

Prerequisites: PostgreSQL 16 (`127.0.0.1:5432`), Memurai Developer 4.1.2 (`127.0.0.1:6379`), Node.js >= 20, pnpm 12.

```powershell
# 1. Copy template to local .env and set your local DATABASE_URL / REDIS_URL
Copy-Item .env.example .env

# 2. Install dependencies, run migrations, generate Prisma client, and seed roles + admin
pnpm install
node --env-file=.env packages/database/node_modules/prisma/build/index.js migrate deploy --schema=packages/database/prisma/schema.prisma
pnpm db:generate
pnpm build
node --env-file=.env packages/database/dist/seed.js

# 3. Run API, Worker, and Web locally
pnpm dev:api
pnpm dev:worker
pnpm dev:web
```

- **Web UI:** `http://localhost:3000` (default dev admin: `admin@aargroup.local`)
- **API:** `http://localhost:4000` (Swagger docs: `http://localhost:4000/docs`)

---

## Documentation Index

- [PRD.md](docs/PRD.md)
- [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [DATABASE.md](docs/DATABASE.md)
- [API.md](docs/API.md)
- [SECURITY.md](docs/SECURITY.md)
- [SPRINTS.md](docs/SPRINTS.md)
- [LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md)
- [TESTING.md](docs/TESTING.md)
- [DEPLOYMENT.md](docs/DEPLOYMENT.md)
- [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)
- [IMPLEMENTATION_GAP_ANALYSIS.md](docs/IMPLEMENTATION_GAP_ANALYSIS.md)
- [RELEASE_CANDIDATE_1.0_REPORT.md](docs/RELEASE_CANDIDATE_1.0_REPORT.md)
