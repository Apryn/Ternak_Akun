# API Documentation — TERNAK AKUN (Sprint 0)

- **Base URL (Local):** `http://localhost:4000`
- **Interactive Swagger / OpenAPI:** `http://localhost:4000/docs`

## 1. Standard Response Envelope

Every endpoint returns a consistent JSON envelope validated by `@ternak-akun/contracts`:

```json
{
  "success": true,
  "data": {},
  "error": null,
  "meta": {
    "requestId": "uuid-v4",
    "timestamp": "2026-12-10T10:00:00.000Z"
  }
}
```

## 2. Error Response Format

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": []
  },
  "meta": {
    "requestId": "uuid-v4",
    "timestamp": "2026-12-10T10:00:00.000Z"
  }
}
```

## 3. Sprint 0 Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Service liveness, version, environment, and uptime |
| `GET` | `/health/database` | PostgreSQL connectivity and query latency (`SELECT 1`) |
| `GET` | `/health/queue` | Redis ping latency and BullMQ job counts across all 5 queues |
| `GET` | `/docs` | Swagger UI (OpenAPI 3.0 specification) |

> Business automation endpoints (Auth, Accounts, AI Generation, Scheduling, Publishing) are intentionally deferred to Sprints 1–7 per Sprint 0 scope lock.
