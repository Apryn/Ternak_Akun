# System Architecture — TERNAK AKUN

## 1. High-Level Architecture

Ternak Akun uses a **pnpm TypeScript strict monorepo** with three independently runnable applications and six shared packages:

```text
[ Next.js Web Dashboard (apps/web) ]
                 |  REST + Shared Zod Contracts
                 v
[ NestJS REST API (apps/api) ] ------> [ PostgreSQL (Prisma) ]
                 |
                 |  BullMQ Jobs (Redis)
                 v
[ Independent Worker (apps/worker) ]
   ├── @ternak-akun/ai-engine (Provider-independent; Gemini planned)
   ├── @ternak-akun/media-engine (FFmpeg + S3 storage abstraction)
   └── @ternak-akun/platform-adapters (TikTok integration boundary)
```

## 2. Workspace Responsibilities

| Workspace | Responsibility |
| --- | --- |
| `apps/web` | Next.js App Router dark SaaS UI; consumes `@ternak-akun/contracts` only (no server secrets). |
| `apps/api` | NestJS modular REST API, validation, Swagger/OpenAPI, health checks, audit logging, job enqueueing. |
| `apps/worker` | Independent BullMQ consumer processing background jobs across 5 queues with graceful shutdown. |
| `packages/database` | Single source of truth for Prisma schema, SQL migrations, and `PrismaClient` factory. |
| `packages/contracts` | Shared Zod schemas, status enums, API envelope types, and queue names. |
| `packages/config` | Centralized env validation (`validateServerEnv`), secret redaction, password hashing, AES-256-GCM encryption. |
| `packages/ai-engine` | `AiContentProvider` interface + Sprint 0 `MockAiContentProvider`. |
| `packages/media-engine` | `MediaEngine` (FFmpeg) & `ObjectStorageAdapter` (S3) interfaces + Sprint 0 mocks. |
| `packages/platform-adapters` | `SocialPlatformAdapter` interface + `MockTikTokPlatformAdapter` compliance guardrail. |

## 3. Dependency Boundaries (Acyclic)

- `packages/contracts` -> zero internal workspace dependencies.
- `packages/config` -> zero internal workspace dependencies.
- `packages/database` -> zero internal workspace dependencies.
- `packages/ai-engine`, `packages/media-engine` -> zero internal workspace dependencies.
- `packages/platform-adapters` -> depends only on `packages/contracts`.
- `apps/web` -> depends only on `packages/contracts` (NEVER `packages/config` or `packages/database`).
- `apps/api` -> depends on `config`, `contracts`, `database`.
- `apps/worker` -> depends on `config`, `contracts` (and `database`, `ai-engine`, `media-engine`, `platform-adapters` in Sprints 2–6).

## 4. Worker & Queue Architecture

Five dedicated BullMQ queues run over Redis (`maxmemory-policy noeviction`):
1. `ai-generation`
2. `media-processing`
3. `content-scheduling`
4. `publishing`
5. `analytics-sync`

All queues use explicit retry settings (`attempts: 3`, exponential backoff starting at `2000ms`), deterministic deduplication via `jobId`, structured redacted logging, and `SIGINT`/`SIGTERM` graceful shutdown.

## 5. Development & Deployment Layout

- **Local Development (Native Windows):** Runs directly on Windows without Docker Desktop or WSL2 using **PostgreSQL 16 Native** (`localhost:5432`), **Memurai** Redis-compatible Windows Service (`localhost:6379`), and Node.js (`apps/web`, `apps/api`, `apps/worker`). `docker-compose.yml` is retained only as an optional reference for containerized or non-Windows environments.
- **Production Target (Initial VPS):** Single Linux VPS running Web (Next.js), API (NestJS), Worker (BullMQ consumer), Scheduler, PostgreSQL, Redis, and S3-compatible object storage. Worker scales independently from web/API.
