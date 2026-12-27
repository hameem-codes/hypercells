# Hypercells — Financial Document Processing Prototype (Phase 1)

Intelligent financial document processing and accounting automation platform built with **React + TypeScript + Vite** (frontend) and **FastAPI + SQLAlchemy 2.x + SQLite** (backend).

## Prototype Scope (Phase 1)
- **Implemented (Real):** Cookie-based demo authentication (`scrypt`), file upload & SHA-256 duplicate detection, immutable financial revisions, exact integer-paise financial validation (with Indian FY duplicate detection), revision-bound human approvals, idempotent UTF-8 CSV/ZIP/manifest accounting exports with formula-injection protection, human-confirmed vendor learned mappings, backend-driven dashboard analytics, append-only audit logs, workspace settings persistence, member listing, and deterministic 8-check dataset verification.
- **Simulated:** Document extraction uses a deterministic SHA-256 fixture provider (`backend/app/services/extraction/`). Unknown documents require manual entry.
- **Deferred (Phase 2):** Real OCR / vision AI extraction, live Tally voucher posting, MCP server, PostgreSQL migration, production RBAC/SSO/invitations, stock-item mappings, and XLSX export.

## Prerequisites
- **Node.js** `v24.11.0` / **npm** `11.6.1`
- **Python 3.11** (via `py -3.11` on Windows; virtual environment at `backend/.venv`)

## Quick Start (Windows PowerShell)
```powershell
# Start both backend (127.0.0.1:8000) and frontend (127.0.0.1:5173)
.\scripts\start-demo.ps1

# Stop safely (preserves all data)
.\scripts\stop-demo.ps1

# Reset demo workspace safely (backs up backend/data/ first; never touches backend/demo/)
.\scripts\reset-demo.ps1
```

## Local Demo Credentials
- **Email:** `demo@hypercells.app`
- **Password:** `demo1234`
- **Workspace:** `ABC Enterprises` (Administrator: `Syed Mateen`)

## Sample Documents
Located in `backend/demo/documents/`:
- `ABC_Invoice_001.pdf` (`₹11,800` actual / `₹11,300` simulated extraction — intentional ₹500 mismatch)
- `ABC_Invoice_003.pdf` (`₹3,540` — same supplier `29DEMO1111B1Z1` for mapping reuse)
- `Metro_Invoice_002.pdf` (`₹5,900` — interstate IGST)
- `Office_Receipt.jpg` (`₹1,450` — thermal receipt, unstated GST blank)

## Automated Tests
```powershell
# Backend (56 tests)
Set-Location backend
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pip check

# Frontend (typecheck, build, 9 Node test suites)
Set-Location ..
npm run typecheck
npm run build
npm test
```

## Key Documentation
- [Quick-Start Guide](docs/phase-1/DEMO_QUICKSTART.md)
- [5–8 Min Guide Demo Script](docs/phase-1/GUIDE_DEMO_SCRIPT.md)
- [Troubleshooting Guide](docs/phase-1/DEMO_TROUBLESHOOTING.md)
- [Prototype Scope Matrix](docs/phase-1/PROTOTYPE_SCOPE_MATRIX.md)
- [Phase 2 Handoff](docs/phase-1/PHASE_2_HANDOFF.md)
- [Final Acceptance Report](docs/phase-1/PHASE_1_11_FINAL_ACCEPTANCE_REPORT.md)
