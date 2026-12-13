# TERNAK AKUN

**AAR Group · Internal Multi-Account TikTok Content Automation Platform**

Ternak Akun is an internal content automation platform built for managing 5–20 TikTok accounts with hybrid AI + video template production, scheduling, compliant platform publishing, and performance monitoring.

> **Compliance Notice:** Automated TikTok publishing is strictly gated behind `@ternak-akun/platform-adapters` until official TikTok OAuth, Content Posting API eligibility, app audit, privacy selection, and user consent requirements are verified. No moderation evasion, scraping, browser automation, or social password storage is implemented.

## Repository Structure

```text
ternak-akun/
├── apps/
│   ├── web/                  # Next.js App Router dark SaaS dashboard
│   ├── api/                  # NestJS REST API + Swagger/OpenAPI (/docs)
│   └── worker/               # Independent BullMQ background worker
├── packages/
│   ├── database/             # Prisma schema, migrations, PrismaClient (Single Source of Truth)
│   ├── contracts/            # Shared Zod schemas & TypeScript contracts
│   ├── config/               # Env validation, secret redaction, password & AES-256-GCM crypto
│   ├── ai-engine/            # Provider-independent AI interface (+ Sprint 0 mock)
│   ├── media-engine/         # FFmpeg & S3 storage abstractions (+ Sprint 0 mocks)
│   └── platform-adapters/    # TikTok integration boundary (+ Sprint 0 mock)
├── infrastructure/
│   ├── docker/               # Optional container/deployment reference (not used in local dev)
│   └── scripts/              # Native Windows service check script
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── SECURITY.md
│   ├── API.md
│   └── SPRINTS.md
├── .env.example
├── docker-compose.yml        # Preserved as optional non-dev / deployment reference
├── pnpm-workspace.yaml
└── package.json
```

## Prerequisites (Native Windows Development — No Docker / No WSL2)

Development runs natively on Windows without Docker Desktop or WSL2:

- **Node.js** `>= 20` (tested on Node 24) + `corepack pnpm`
- **PostgreSQL 16 Native** (Windows Service on `localhost:5432`)
- **Memurai Developer** (Redis-compatible Windows Service on `localhost:6379`, `maxmemory-policy noeviction`)

### Installing Native Services (PowerShell as Administrator)

```powershell
# 1. Install PostgreSQL 16 Native
winget install -e --id PostgreSQL.PostgreSQL.16

# 2. Install Memurai Developer (Redis-compatible Windows Service)
winget install -e --id Memurai.MemuraiDeveloper
```

Create the local development database & role in PostgreSQL 16 (matching `.env.example`):

```sql
CREATE USER ternak_akun WITH PASSWORD 'ternak_akun_dev';
CREATE DATABASE ternak_akun OWNER ternak_akun;
```

Verify both Windows Services are running:

```powershell
.\infrastructure\scripts\check-infra.ps1
```

> **Note on Docker Compose:** `docker-compose.yml` is preserved in the repository strictly as an optional reference for non-Windows or containerized environments. It is **not** used for local Windows development.

## Local Setup

1. **Copy environment template:**
   ```powershell
   Copy-Item .env.example .env
   ```
   Ensure `.env` points to:
   - `DATABASE_URL=postgresql://ternak_akun:ternak_akun_dev@localhost:5432/ternak_akun?schema=public`
   - `REDIS_URL=redis://localhost:6379`
2. **Install dependencies & build shared packages:**
   ```powershell
   corepack pnpm install
   corepack pnpm --filter "./packages/*" build
   ```
3. **Generate Prisma client & apply migrations against native PostgreSQL:**
   ```powershell
   corepack pnpm --filter @ternak-akun/database db:generate
   corepack pnpm --filter @ternak-akun/database db:migrate:deploy
   corepack pnpm --filter @ternak-akun/database verify:live
   ```
4. **Verify live BullMQ integration against Memurai:**
   ```powershell
   corepack pnpm --filter @ternak-akun/worker verify:live
   ```
5. **Run applications locally (in separate terminals):**
   ```powershell
   corepack pnpm --filter @ternak-akun/api dev      # NestJS API on http://localhost:4000 (Swagger: /docs)
   corepack pnpm --filter @ternak-akun/worker dev   # BullMQ Worker (5 queues)
   corepack pnpm --filter @ternak-akun/web dev      # Next.js Dashboard on http://localhost:3000
   ```

## Quality & Verification Scripts

```powershell
corepack pnpm -r typecheck
corepack pnpm exec eslint .
corepack pnpm -r test
corepack pnpm --filter "./apps/*" build
```

## Documentation

- [Product Requirements (PRD)](./docs/PRD.md)
- [System Architecture](./docs/ARCHITECTURE.md)
- [Database Design & Migrations](./docs/DATABASE.md)
- [Security & Compliance](./docs/SECURITY.md)
- [API Reference](./docs/API.md)
- [Sprint Roadmap (Sprint 0–8)](./docs/SPRINTS.md)
