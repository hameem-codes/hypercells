# Hypercells Backend (Phase 1.1 Foundation)

Lightweight FastAPI + SQLAlchemy 2.x + SQLite backend foundation for the Hypercells Phase 1 working prototype.

## Python Setup (Windows PowerShell)

Use **Python 3.11** explicitly via the Windows Python launcher (`py -3.11`):

```powershell
py -3.11 -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
backend\.venv\Scripts\python.exe -m pip check
```

Do not rely on `python`, `python3`, or standalone `pip` on `PATH` if they resolve to Microsoft Store aliases.

## Configuration

Copy `backend/.env.example` to `backend/.env` only when overriding defaults. Relative storage and SQLite paths are resolved relative to `backend/`, never the current working directory.

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_NAME` | `Hypercells` | Display name in health/OpenAPI metadata |
| `APP_VERSION` | `0.1.0` | Application version |
| `APP_ENV` | `development` | Environment (`development`, `testing`, `production`) |
| `API_PREFIX` | `/api/v1` | Versioned API prefix |
| `DEMO_MODE` | `true` | Distinguishes prototype demo mode from production |
| `DATA_DIR` | `data` | Base runtime directory |
| `UPLOAD_DIR` | `data/uploads` | Local upload storage root |
| `EXPORT_DIR` | `data/exports` | Local CSV export storage root |
| `DATABASE_URL` | `sqlite:///./data/hypercells.db` | SQLAlchemy DB URL |
| `ALLOWED_ORIGINS` | `http://127.0.0.1:5173,http://localhost:5173` | Explicit CORS origins |
| `MAX_UPLOAD_SIZE_BYTES` | `10485760` | 10 MiB default upload limit |

## Running the Backend

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

- Health: `http://127.0.0.1:8000/api/v1/health`
- Readiness: `http://127.0.0.1:8000/api/v1/ready`
- Metadata: `http://127.0.0.1:8000/api/v1/meta`
- OpenAPI docs (non-production only): `http://127.0.0.1:8000/docs`

## Running Tests

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m pytest -q
```

All tests use isolated temporary SQLite databases and storage directories and never touch `backend/data/hypercells.db`.

## Scope Notice (Phase 1.6)

Implemented: system endpoints (`/health`, `/ready`, `/meta`), idempotent local demo workspace initialization (`DEMO_MODE=true` and `APP_ENV` in `{"development", "testing"}`), `scrypt` password hashing, persistent hashed `user_sessions`, `HttpOnly` cookie auth (`/auth/login`, `/auth/me`, `/auth/logout`), same-origin CSRF check, `/workspace/summary`, `/workspace/settings`, document upload & deterministic mock extraction (`/documents/upload`, `/documents/{id}`, `/documents/{id}/file`), immutable human revisions (`/documents/{id}/revisions`), deterministic financial validation with Indian FY duplicate detection (`/documents/{id}/validate`), revision-bound human approval workflow (`/documents/{id}/approval-requests`, `/approvals`, `/approvals/{id}`, `/approvals/{id}/approve`, `/approvals/{id}/return`), and the reusable `assert_export_authorized()` guard for Phase 1.7.

CSV export generation/deliveries, learned mapping mutations, Tally, and MCP are **not** implemented yet.
