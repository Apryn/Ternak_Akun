# TERNAK AKUN — Deployment & Production Guardrails

> **CRITICAL NOTICE:** Release Candidate 1.0 is strictly for **local Windows development and internal testing**. **DO NOT deploy automatically to AAR Group's production VPS** (which hosts Casper, Secmon, and MotoDoct).

## Production Readiness Prerequisites (Before Any Future Deployment)

1. Explicit written approval from AAR Group project owner.
2. Dedicated production PostgreSQL 16 database and Redis (`noeviction`) instance isolated from Casper, Secmon, and MotoDoct.
3. Strong random `JWT_SECRET` and `ENCRYPTION_KEY` (>= 32 chars) configured via production secret manager.
4. `GEMINI_API_KEY` provisioned if live AI generation is required.
5. Official TikTok for Developers app registration, OAuth redirect URI verification, and Content Posting API audit approval if automated publishing is desired (otherwise keep `MANUAL_WORKFLOW`).
6. Verified `pg_dump` automated backup schedule and tested restore drill on staging.
