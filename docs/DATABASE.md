# Database Design & Migration Strategy — TERNAK AKUN

The single source of truth for database schema and migrations is `packages/database/prisma/schema.prisma`.

## 1. Initial Entity-Relationship Diagram (Sprint 0)

```mermaid
erDiagram
    User ||--o{ UserRole : has
    Role ||--o{ UserRole : assigned_to
    User ||--o{ ContentPost : creates
    User ||--o{ AuditLog : performs
    Niche ||--o{ SocialAccount : categorizes
    Niche ||--o{ ContentPillar : defines
    SocialAccount ||--o{ ContentPost : owns
    SocialAccount ||--o{ PublishingJob : targets
    ContentPillar ||--o{ ContentPost : classifies
    ContentPost ||--o{ MediaAsset : attaches
    ContentPost ||--o{ PublishingJob : dispatches
    PublishingJob ||--o{ PublishingLog : records
```

## 2. Core Tables (11 Models)

- `users`, `roles`, `user_roles` — Internal operator identity and RBAC.
- `niches`, `content_pillars` — Content taxonomy for 5–20 accounts.
- `social_accounts` — Managed TikTok accounts with `AccountStatus` and `PublishingEligibilityStatus` (`NOT_CONNECTED`, `CONNECTED`, `PUBLISHING_ELIGIBLE`). Never stores social passwords.
- `content_posts` — Content lifecycle from `IDEA` to `PUBLISHED`.
- `media_assets` — S3 object metadata, checksums, and video duration.
- `publishing_jobs` — Idempotent (`idempotency_key` unique) publishing execution records.
- `publishing_logs` — Granular per-job audit/execution trace.
- `audit_logs` — Immutable security and operational audit trail.

## 3. Conventions

- **Primary Keys:** UUID (`@id @default(uuid()) @db.Uuid`).
- **Timestamps:** `created_at` (`@default(now())`) and `updated_at` (`@updatedAt`) on every table.
- **Deletion Policies:** Explicit `onDelete` (`Cascade` for join/log tables, `Restrict` for core business integrity, `SetNull` for optional references).
- **Indexing:** Indexed on foreign keys, status enums, `scheduled_for`, and audit lookup fields.
- **Controlled Statuses:** Strictly enforced via PostgreSQL native enums.

## 4. Migration Strategy

1. Edit `packages/database/prisma/schema.prisma`.
2. Validate schema: `pnpm db:validate`.
3. Create development migration: `pnpm db:migrate:dev --name <descriptive_name>`.
4. Regenerate client: `pnpm db:generate`.
5. In staging/production, apply only reviewed SQL migrations via `pnpm db:migrate:deploy` (never `db push`).
