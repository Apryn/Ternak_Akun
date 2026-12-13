# TERNAK AKUN — REST API Reference (RC 1.0)

**Base URL (Local):** `http://localhost:4000`  
**Swagger UI:** `http://localhost:4000/docs`  
**Envelope:** Every endpoint returns `{ success, data, error, meta: { requestId, timestamp } }`.  
**Auth:** Bearer JWT (`Authorization: Bearer <token>`) enforced globally by `JwtAuthGuard` (except `@Public()` routes `/health*` and `/auth/login`).

---

## Endpoint Groups

### Health (`@Public()`)
- `GET /health` — API liveness & uptime
- `GET /health/database` — PostgreSQL connectivity & latency
- `GET /health/queue` — Memurai/Redis & 5 BullMQ queues job counts

### Authentication (`/auth`)
- `POST /auth/login` (`@Public()`) — Authenticate with email/password, returns JWT + user profile
- `POST /auth/logout` — Revoke current DB session
- `GET /auth/me` — Current authenticated user profile & roles
- `POST /auth/change-password` — Update password & revoke all other sessions
- `GET /auth/sessions` — List active sessions
- `DELETE /auth/sessions/:id` — Revoke specific session

### Users & RBAC (`/users`)
- `GET /users` (`users:read`) — List organization users
- `GET /users/roles` (`users:read`) — List RBAC roles & user counts
- `POST /users` (`users:write`) — Create user with roles
- `PATCH /users/:id` (`users:write`) — Update profile, active status, or roles
- `DELETE /users/:id` (`users:write`) — Deactivate user & revoke sessions

### Dashboard & TikTok Accounts (`/dashboard`, `/accounts`)
- `GET /dashboard/summary` (`accounts:read`) — Real DB KPIs, performance summary, recent audit activity
- `GET /accounts` (`accounts:read`) — Search, filter, sort, paginate accounts
- `GET /accounts/:id` (`accounts:read`) — Account detail, health, TikTok eligibility, activity logs
- `GET /accounts/:id/tiktok-eligibility` (`accounts:read`) — Official TikTok API eligibility & OAuth URL status
- `POST /accounts` (`accounts:write`) — Register internal TikTok account
- `PATCH /accounts/:id` (`accounts:write`) — Update account metadata, niche, notes
- `DELETE /accounts/:id` (`accounts:write`) — Archive account (soft delete)
- `POST /accounts/bulk` (`accounts:write`) — Bulk `ARCHIVE`, `RESTORE`, `ASSIGN_NICHE`, `SET_STATUS`

### Niches, Pillars & Content Strategy
- `GET /niches`, `POST /niches`, `PATCH /niches/:id`, `DELETE /niches/:id`
- `GET /pillars`, `POST /pillars`, `DELETE /pillars/:id`
- `GET /strategies`, `POST /strategies`, `DELETE /strategies/:id`
- `GET /strategies/relationships` — Account ↔ Niche ↔ Pillar ↔ Strategy map

### AI Content Engine (`/ai`)
- `GET /ai/status` — Active provider (`gemini` or `mock-ai-provider`), `isMock`, usage stats
- `GET /ai/generations` — List saved AI generations
- `POST /ai/generate` (`ai:generate`) — Execute any of the 10 AI types (`IDEA`, `SCRIPT`, `CAPTION`, `HOOK`, `CTA`, `HASHTAGS`, `VARIATION`, `CALENDAR`, `QUALITY_REVIEW`, `POLICY_CHECK`), sync or async via BullMQ
- `PATCH /ai/generations/:id` — Edit output or set `APPROVED`/`REJECTED`
- `POST /ai/generations/:id/convert-to-post` — Convert AI generation into a `ContentPost`

### Content CMS & Calendar (`/content`)
- `GET /content`, `GET /content/:id`, `POST /content`, `PATCH /content/:id`, `DELETE /content/:id`
- `GET /content/calendar?view=daily|weekly|monthly&date=YYYY-MM-DD` — `Asia/Jakarta` grouped calendar
- `POST /content/:id/submit-approval` — Transition to `PENDING_APPROVAL` & notify reviewers
- `POST /content/:id/approve` (`content:approve`) — Approve for scheduling
- `POST /content/:id/reject` (`content:approve`) — Reject with reason
- `POST /content/:id/variations` — Create linked variation post

### Media Library (`/media`)
- `GET /media` — List assets + local FFmpeg runtime status
- `POST /media/upload` (`multipart/form-data`) — Upload video/image (MIME/size/SHA-256 validated; queues FFmpeg inspection)
- `GET /media/:id/download` — Authenticated asset stream
- `DELETE /media/:id` — Owner/Admin asset deletion

### Scheduling & Publishing (`/publishing`)
- `GET /publishing/jobs`, `GET /publishing/jobs/:id`
- `POST /publishing/schedule` — Pre-publish validation, idempotency enforcement, BullMQ dispatch, export package generation
- `POST /publishing/jobs/:id/cancel` — Safe cancellation for pending jobs
- `POST /publishing/jobs/:id/mark-manual-published` — Confirm manual TikTok publish & close audit trail

### Analytics, Account Health, Audit, Notifications & Settings
- `GET /analytics/overview`, `POST /analytics/snapshots`, `GET /analytics/account-health`
- `GET /audit-logs` (`audit:read`)
- `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`
- `GET /notifications/preferences`, `PATCH /notifications/preferences`
- `GET /settings`, `PUT /settings/:key`
