# Product Requirements Document (PRD) — TERNAK AKUN

- **Organization:** AAR Group
- **Product Type:** Internal Web Application (Content Automation Platform)
- **Primary Platform:** TikTok
- **Initial Capacity:** 5–20 managed accounts
- **Current Milestone:** Sprint 0 — Foundation & Infrastructure

## 1. Product Objectives

Ternak Akun is an end-to-end **content automation platform**, not a simple auto-uploader. Its core objectives are:
1. Centralize management of 5–20 internal TikTok accounts organized by niche and content pillar.
2. Automate topic ideation, script generation, and caption drafting via a provider-independent AI layer (Gemini planned first).
3. Produce consistent vertical videos using hybrid AI + FFmpeg templates stored in S3-compatible object storage.
4. Enforce quality control (`QC_PENDING -> APPROVED`) before scheduling.
5. Schedule and dispatch content reliably via independent background workers.
6. Publish strictly through compliant, officially authorized TikTok APIs once eligibility and audit requirements are met.
7. Monitor account health and post performance from a single dashboard.

## 2. User Roles (RBAC Plan)

| Role | Responsibilities |
| --- | --- |
| `SUPER_ADMIN` | Full platform governance, role assignment, security & infrastructure settings |
| `ADMIN` | Account registry, niche/pillar configuration, publishing eligibility controls |
| `CONTENT_OPERATOR` | Trigger AI generation, edit scripts/templates, schedule approved content |
| `REVIEWER` | Quality control review (`APPROVED` / `REJECTED`) before scheduling |
| `VIEWER` | Read-only access to overview, content library, and analytics |

## 3. Product Modules

1. **Overview:** System health telemetry and operational KPIs.
2. **Accounts:** Multi-account registry, niche assignment, and 3-state TikTok readiness (`NOT_CONNECTED`, `CONNECTED`, `PUBLISHING_ELIGIBLE`).
3. **AI Content Engine:** Provider-independent topic, script, caption, and policy review pipeline.
4. **Content Library:** Lifecycle management (`IDEA` -> `PUBLISHED`) and media asset preview.
5. **Scheduler:** Automated cadence planning and slot management.
6. **Publishing Queue:** Idempotent job execution, retries, and publishing logs.
7. **Analytics:** Cross-account and per-pillar performance tracking.
8. **Account Health:** OAuth status, token expiry warnings, and error diagnostics.
9. **Settings:** RBAC, workspace preferences, and audit visibility.

## 4. Functional Requirements (Phased)

- **Sprint 0 (Locked):** Monorepo, validated config, PostgreSQL + Prisma initial schema, NestJS health API, BullMQ 5-queue worker foundation, Next.js dark dashboard shell, shared contracts, mock abstractions, documentation, tests.
- **Sprint 1–8:** Auth/RBAC, account registry, Gemini AI generation, FFmpeg rendering, QC workflow, scheduler, compliant TikTok publishing adapter, analytics, and VPS production hardening.

## 5. Non-Functional Requirements

- **Scale:** Designed cleanly for 5–20 accounts with concurrent background processing without overengineering.
- **Isolation:** Independent worker processes so heavy video/AI jobs never block the dashboard or API.
- **Reliability:** Explicit retry policies, idempotency keys, and structured failure tracking.
- **Security & Compliance:** No social account passwords stored; AES-256-GCM encryption for future OAuth tokens; strict compliance with TikTok Developer Terms and Content Sharing Guidelines.
