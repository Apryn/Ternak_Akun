# Security & Compliance Architecture — TERNAK AKUN

## 1. Secrets Management Policy

- Real secrets are **never** committed to Git (`.env`, `.env.*.local` are gitignored).
- `.env.example` contains only safe development defaults or empty placeholders.
- `@ternak-akun/config` validates all required variables at startup and fails fast on invalid configuration.
- In `production`, `JWT_SECRET` and `ENCRYPTION_KEY` (minimum 32 characters) are strictly enforced.
- Frontend (`apps/web`) never imports `@ternak-akun/config` and only reads public `NEXT_PUBLIC_*` variables.

## 2. Credential & Token Protection

- **User Passwords:** Hashed with Node.js native `scrypt` + per-password random 16-byte salt + constant-time comparison (`crypto.timingSafeEqual`).
- **Social Account Passwords:** **Strictly forbidden.** Ternak Akun will never collect, store, or transmit TikTok account passwords.
- **Future OAuth Tokens:** Encrypted at rest using authenticated encryption (`AES-256-GCM` via `@ternak-akun/config`), never returned in API responses, and never written to logs.

## 3. Log Redaction & Audit Trail

- All structured logs in `apps/api` and `apps/worker` pass through `redactSecrets()` before output, automatically scrubbing keys matching `password`, `secret`, `token`, `apiKey`, `authorization`, `cookie`, `credential`, and database/Redis URL passwords.
- `AuditModule` records security-relevant actions to `audit_logs` with redacted metadata.

## 4. HTTP & API Security

- Security headers enabled via `helmet`.
- Explicit CORS allowlist configured from `CORS_ORIGINS`.
- Input validation via `ZodValidationPipe` backed by `@ternak-akun/contracts`.
- Global exception filter prevents stack traces or internal database errors from leaking to clients.

## 5. RBAC Plan (Sprint 1 Activation)

- `packages/database` defines `User`, `Role`, and `UserRole`.
- `apps/api/src/modules/auth/rbac.boundary.ts` defines the `@Roles()` metadata decorator and `AuthenticatedPrincipal` interface ready for JWT + RBAC guards in Sprint 1.

## 6. TikTok Platform Compliance

- Automated publishing is disabled until TikTok Developer API eligibility, app audit, privacy level selection, and explicit user consent are verified.
- No moderation evasion, fingerprint spoofing, scraping, or browser automation is permitted.
