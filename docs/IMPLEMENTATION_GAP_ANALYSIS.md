# TERNAK AKUN — Implementation Gap Analysis (Phase A Audit)

**Audit Date:** 2026-12-14  
**Baseline:** Sprint 0 Verified (PostgreSQL 16.16 + Memurai 4.1.2 + BullMQ + NestJS API + Next.js App Router + Vitest 9/9)  
**Target:** Release Candidate 1.0 (Full Internal MVP — AAR Group)

---

## 1. Executive Summary

Sprint 0 established a clean, strict-TypeScript modular monolith with verified local Windows native infrastructure (`127.0.0.1:5432` PostgreSQL 16.16, `127.0.0.1:6379` Memurai 4.1.2 `noeviction`), 11 Prisma models, 5 BullMQ queues, scrypt/AES-256-GCM/secret-redaction utilities, and a dark-mode Next.js App Router shell.

However, all domain modules beyond health checks are currently placeholders or mock abstractions. This document maps every gap between Sprint 0 and Release Candidate 1.0.

---

## 2. Repository & Infrastructure Audit

| Area | Sprint 0 State | Gap to RC 1.0 |
|---|---|---|
| **Git Repository** | Not initialized in `d:\Developer\Ternak_Akun` | Initialize local Git repo (ensuring `.env` is ignored via `.gitignore`) and create phase checkpoints |
| **PostgreSQL 16.16** | 11 tables migrated (`20261210000000_init`), live verified | Add MVP models/columns (sessions, OAuth encrypted token vault, content strategy, AI generations, content revisions, analytics snapshots, notifications, system settings) + non-destructive migrations + seed + backup/restore scripts |
| **Memurai 4.1.2 + BullMQ** | Verified (`noeviction`, enqueue/complete/retry/dedupe/shutdown) | Wire all 5 queues (`ai-generation`, `media-processing`, `content-scheduling`, `publishing`, `analytics-sync`) to real database-backed processors |
| **FFmpeg / ffprobe** | Not installed in local `PATH` | Implement `FfmpegMediaEngine` with runtime binary detection + transparent fallback to metadata-only upload/management when FFmpeg binary is absent |
| **External Credentials** | Optional in `.env` (Gemini, S3, TikTok not configured locally) | Implement real provider adapters with automatic transparent fallback: `MockAiContentProvider` (labeled `isMock: true`), `LocalDiskObjectStorageAdapter` (S3-compatible fallback), and TikTok `MANUAL_MODE` / `DISABLED` eligibility gate |

---

## 3. Domain Module Gap Matrix

| Phase | Domain | Sprint 0 State | Required for RC 1.0 |
|---|---|---|---|
| **B** | Auth, Sessions, Users & RBAC | Only `rbac.boundary.ts` metadata decorator + `crypto.ts` scrypt helpers | Full JWT + DB-backed `UserSession` auth (login, logout, refresh/me, change password, session expiry), `JwtAuthGuard`, `RolesGuard`, 4 canonical roles (`SUPER_ADMIN`, `ADMIN`, `OPERATOR`, `VIEWER`) with explicit permission matrix, User & Role CRUD APIs, ownership checks, rate limiting |
| **C** | Dashboard & Account Management | Only `/health` endpoints + static empty cards | Real DB-backed Dashboard KPI endpoint; full `SocialAccount` CRUD, archive/soft-delete, search/filter/sort/pagination, bulk actions, internal notes, connection/eligibility/health status, activity history |
| **D** | Niche & Content Strategy | `Niche` and `ContentPillar` tables only, no API | Full Niche CRUD, ContentPillar CRUD, Account-to-Niche assignment, `ContentStrategy` (per-account & reusable templates: audience, tone, guidelines, objectives, formats, keywords/hashtags), relationship view |
| **E** | AI Content Engine | `MockAiContentProvider` with 4 basic methods | Full 10-capability AI engine (idea, script, caption, hook, CTA, hashtags, variations, calendar, quality review, policy pre-check), `GeminiAiContentProvider` with timeout/retry/Zod validation/prompt versioning + transparent `MockAiContentProvider`, `AiGeneration` persistence, usage/token logging, worker-backed async generation, convert-to-post |
| **F** | Content Management & Calendar | `ContentPost` table with Sprint 0 enum, no API | Expand `ContentStatus` (`DRAFT`, `AI_GENERATED`, `EDITING`, `PENDING_APPROVAL`, `APPROVED`, `SCHEDULED`, `PROCESSING`, `PUBLISHED`, `FAILED`, `ARCHIVED`), full CRUD, editor, variations (`parentPostId`), approval workflow, `ContentRevision` history, duplicate content warning, Daily/Weekly/Monthly calendar (`Asia/Jakarta`) |
| **G** | Media Management & Video Engine | `MediaAsset` table + `MockMediaEngine` / `MockObjectStorageAdapter` | Multipart upload (video/image) with MIME/size validation & SHA-256 checksum, local/S3 storage abstraction, preview streaming, ownership/deletion, FFmpeg worker job (`media-processing`) for metadata/thumbnail/validation with graceful fallback |
| **H** | TikTok Platform Adapter | `MockTikTokPlatformAdapter` | Official TikTok for Developers compliance gate, OAuth/refresh/profile/publish/status abstraction, encrypted token storage (`SocialAccountToken` AES-256-GCM), `MANUAL_MODE` export-ready package & manual publish logging when official Content Posting API audit/credentials are absent |
| **I** | Scheduling & Publishing Workflow | `PublishingJob` + `PublishingLog` tables only | Schedule validation (auth, approval, media, metadata, eligibility, time), idempotency key enforcement, BullMQ delayed/queued jobs (`content-scheduling`, `publishing`), cancellation, retry tracking, manual publish recording, queue monitoring |
| **J** | Analytics & Account Health | Static placeholder pages | `AnalyticsSnapshot` (source-tagged: `OFFICIAL_API`, `MANUAL_ENTRY`, `INTERNAL_APP`), metrics (views, likes, comments, shares, followers, engagement rate), Account Health diagnostics (connection, token expiry warning, failure warning, missing schedule) without false shadowban claims |
| **K** | Audit, Notifications & Settings | `AuditService.record()` only | Queryable `AuditLog` API, `Notification` + `NotificationPreference` center, `SystemSetting` (AI, storage, platform, queue settings with secret redaction) |
| **L** | Frontend UI/UX | 9 placeholder pages + `SystemHealthPanel` | Full dark-mode authenticated workspace: Login, Dashboard, Accounts, Strategy/Niches, AI Studio, Content CMS, Content Calendar, Media Library, Publishing Queue, Analytics, Account Health, Notifications, Users & Roles, Audit & Settings — zero dead buttons |

---

## 4. Security & Compliance Gaps Identified

1. **Authentication & Route Protection:** All API routes currently lack global JWT authentication and RBAC enforcement.
2. **Rate Limiting:** No API rate limiting middleware installed yet.
3. **Token Vault:** No dedicated encrypted `SocialAccountToken` table yet for AES-256-GCM OAuth token persistence.
4. **Role Alignment:** Sprint 0 `roleNameSchema` had `CONTENT_OPERATOR` and `REVIEWER`; RC 1.0 requires canonical `SUPER_ADMIN`, `ADMIN`, `OPERATOR`, `VIEWER` (while keeping clean permission mapping).
5. **Upload Access Control:** Need strict MIME/extension/size validation, safe filename sanitization, and authenticated media access.
6. **TikTok Compliance:** Must never store TikTok passwords, never scrape, never automate browser login, and never simulate real TikTok publication as succeeded when official API eligibility is not granted.

---

## 5. Execution Order

Proceed sequentially through Phases B → L, followed by Unit/Integration/E2E/Performance tests, Backup/Restore verification, full documentation update, and `docs/RELEASE_CANDIDATE_1.0_REPORT.md`.
