# Hypercells — Demo Quick-Start Guide

## 1. Start the Prototype (Windows PowerShell)
```powershell
.\scripts\start-demo.ps1
```
- **Frontend:** `http://127.0.0.1:5173`
- **Backend Health:** `http://127.0.0.1:8000/api/v1/health`
- **OpenAPI Docs (dev only):** `http://127.0.0.1:8000/docs`

## 2. Sign In (Local Demo Credentials)
- **Email:** `demo@hypercells.app`
- **Password:** `demo1234`
- **Workspace:** `ABC Enterprises` (Administrator: `Syed Mateen`)

## 3. Sample Documents Location
`backend/demo/documents/` (upload in this recommended order):
1. `ABC_Invoice_001.pdf` (intentional ₹500 mismatch: PDF ₹11,800 vs extracted ₹11,300)
2. `ABC_Invoice_003.pdf` (same supplier `29DEMO1111B1Z1` — demonstrates learned vendor mapping suggestion)
3. `Metro_Invoice_002.pdf` (interstate IGST ₹5,900)
4. `Office_Receipt.jpg` (thermal receipt ₹1,450, unstated GST kept blank)
5. Re-upload `ABC_Invoice_001.pdf` (demonstrates SHA-256 duplicate detection)

## 4. Stop Safely
```powershell
.\scripts\stop-demo.ps1
```

## 5. Reset Demo Workspace Safely
Only after stopping the server (backs up existing data to `backend/data/backup_<timestamp>/`, never touches `backend/demo/`):
```powershell
.\scripts\reset-demo.ps1
```

## 6. Common Quick Fixes
- **Port 8000 or 5173 occupied:** Run `.\scripts\stop-demo.ps1`.
- **Backend unavailable banner:** Confirm `http://127.0.0.1:8000/api/v1/ready` returns `{"status":"ready"}`.
- **Generated CSV exports location:** Downloaded via **Deliveries** screen (`backend/data/exports/`).
