# TERNAK AKUN — Database Schema & Backup Guide (RC 1.0)

**Engine:** PostgreSQL 16.16 (Windows Native `127.0.0.1:5432`)  
**ORM:** Prisma 6.19.3  
**Schema Source:** [schema.prisma](file:///d:/Developer/Ternak_Akun/packages/database/prisma/schema.prisma)

---

## Applied Migrations

1. `20261210000000_init` — Sprint 0 core 11 tables
2. `20261214000000_mvp_rc1` — Additive enum extensions (`ContentStatus`, `PublishingMode`, `MediaProcessingStatus`, `AiGenerationType`, `AiGenerationStatus`, `AnalyticsSource`, `NotificationType`)
3. `20261214000001_mvp_rc1_tables` — Additive MVP columns & 9 new tables (20 application tables total + `_prisma_migrations`)

---

## 20 Application Tables

| Group | Tables |
|---|---|
| **Auth & RBAC** | `users`, `roles`, `user_roles`, `user_sessions` |
| **Accounts & Strategy** | `niches`, `content_pillars`, `social_accounts`, `social_account_tokens`, `content_strategies` |
| **Content & AI** | `content_posts`, `content_revisions`, `ai_generations` |
| **Media & Publishing** | `media_assets`, `publishing_jobs`, `publishing_logs` |
| **Analytics & Governance** | `analytics_snapshots`, `notifications`, `notification_preferences`, `system_settings`, `audit_logs` |

---

## Seeding Development Data

Idempotent seed script ([seed.ts](file:///d:/Developer/Ternak_Akun/packages/database/src/seed.ts)) seeds the 4 canonical roles (`SUPER_ADMIN`, `ADMIN`, `OPERATOR`, `VIEWER`), initial Super Admin (`admin@aargroup.local`), notification preferences, and 5 default system settings:

```powershell
node --env-file=.env packages/database/dist/seed.js
```

---

## Backup & Restore (Windows Native PostgreSQL 16)

### Backup
```powershell
powershell -ExecutionPolicy Bypass -File infrastructure\scripts\backup-db.ps1
```
Produces a plain-SQL dump in `storage\backups\ternak_akun_YYYYMMDD_HHMMSS.sql` (excluded from Git via `.gitignore`).

### Restore (Target Fresh/Staging Database)
```powershell
powershell -ExecutionPolicy Bypass -File infrastructure\scripts\restore-db.ps1 -BackupFile "storage\backups\ternak_akun_YYYYMMDD_HHMMSS.sql"
```
Never run restore against a populated database without taking a fresh backup first.
