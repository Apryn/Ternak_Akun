# Infrastructure — Docker

Local development infrastructure is managed via root `docker-compose.yml`:
- **PostgreSQL 16** (`postgres:16-alpine`) on port `5432`
- **Redis 7** (`redis:7-alpine`, `appendonly yes`, `maxmemory-policy noeviction` for BullMQ safety) on port `6379`

Production Dockerfiles for `apps/web`, `apps/api`, and `apps/worker` will be added in a later deployment sprint per Sprint 0 scope boundaries.
