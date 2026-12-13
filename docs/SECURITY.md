# TERNAK AKUN — Security & Compliance Audit (RC 1.0)

## Implemented Controls

1. **Password Hashing:** Node.js native `scrypt` (`N=16384, r=8, p=1`, 16-byte per-password random salt, constant-time `timingSafeEqual` verification) in `packages/config/src/crypto.ts`.
2. **Session & JWT Security:** HS256 JWT signed with `JWT_SECRET` + PostgreSQL `user_sessions` SHA-256 token hash tracking. Logout and password changes immediately revoke sessions in the database.
3. **OAuth Token Vault Encryption:** AES-256-GCM authenticated encryption (`encryptSecret`/`decryptSecret`) ready in `social_account_tokens`. TikTok passwords are NEVER collected or stored.
4. **Secret Redaction:** `redactSecrets()` recursively masks `password`, `secret`, `token`, `api_key`, `authorization`, `cookie`, and database/Redis URL credentials in audit logs and settings responses.
5. **Backend RBAC Enforcement:** Global `JwtAuthGuard` enforces `@Roles(...)` and `@RequirePermissions(...)` at the API controller layer across `SUPER_ADMIN`, `ADMIN`, `OPERATOR`, and `VIEWER`.
6. **Organization & Ownership Isolation:** User management scopes to `organizationName` (unless `SUPER_ADMIN`); media deletion enforces uploader ownership or Admin role.
7. **HTTP Security & Rate Limiting:** `helmet()`, strict `CORS_ORIGINS`, sliding-window `RateLimitMiddleware` (`30 req/min` login, `45 req/min` AI, `300 req/min` general), and global `GlobalExceptionFilter` error sanitization.
8. **Upload & Storage Safety:** Strict MIME allowlist (MP4, MOV, WebM, JPEG, PNG, WebP), 250 MB size limit, SHA-256 checksum, path-traversal blocking in `LocalDiskObjectStorageAdapter`, and authenticated download endpoint.
9. **SQL Injection Protection:** 100% parameterized queries via Prisma ORM.
10. **TikTok Platform Compliance:** Official OAuth & Content Posting API eligibility gate enforced; no scraping, no browser automation, no cookie hijacking, no anti-ban or shadowban claims.
