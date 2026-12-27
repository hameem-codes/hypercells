# Hypercells — Demo Troubleshooting Guide

| Symptom | Cause | Safe Fix |
| --- | --- | --- |
| `Python 3.11 virtual environment not found` | `backend\.venv` missing or wrong Python used | Run `py -3.11 -m venv backend\.venv` then `backend\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt` |
| `Port 8000 / 5173 is already in use` | Previous server still running | Run `.\scripts\stop-demo.ps1` |
| `Backend unreachable` in UI | Backend stopped or proxy failed | Check `http://127.0.0.1:8000/api/v1/ready` and restart via `.\scripts\start-demo.ps1` |
| `401 Unauthorized` on protected pages | Session expired or logged out | Sign in again at `/login` (`demo@hypercells.app` / `demo1234`) |
| `SHA-256 mismatch` in Evaluation Lab | Sample file altered | Restore original `backend/demo/documents/*` from Git |
| PDF preview blank | Browser PDF plugin disabled | Open download/content link directly or test in Chrome/Edge |
| Want a clean empty workspace | Prior demo run populated DB | Stop server and run `.\scripts\reset-demo.ps1` (creates backup in `backend/data/backup_<timestamp>/`) |
| `Refusing to reset demo data` | `APP_ENV=production` | Never reset production; unset `APP_ENV` or use `development` |
