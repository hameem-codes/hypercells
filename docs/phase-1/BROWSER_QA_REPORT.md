# Hypercells — Browser QA Report (Phase 1.11)

**Status:** **NOT VERIFIED** (Chrome remote debugging unavailable in this automated environment: `DevToolsActivePort` ENOENT).

## Required Manual User-Assisted Browser Walkthrough
Run `.\scripts\start-demo.ps1`, open `http://127.0.0.1:5173`, and verify across desktop (`1440×900`, `1280×800`) and mobile (`390×844`) viewports with DevTools Console open:

1. **Landing Page:** Renders intact with no console errors; sign-in navigates to `/login`.
2. **Login:** Invalid credentials show error; `demo@hypercells.app` / `demo1234` signs in.
3. **Dashboard (Empty):** `0` documents, `0` approvals, `0` deliveries, `0` learned mappings.
4. **Upload Documents:** Upload `ABC_Invoice_001.pdf`; verify duplicate rejection on re-upload.
5. **Review Studio:** Verify PDF preview (`₹11,800`), simulated total (`₹11,300`), validation mismatch (`₹500`), correction to `11800` (Rev 2), `Mappings` tab confirmation (`Safety Supplies Purchases`), and `Request approval →`.
6. **Approvals:** Acknowledge warning, approve Rev 2, verify counter updates.
7. **Learned Mappings:** Verify `ABC_Invoice_003.pdf` suggests existing mapping (`usage: 1`), confirm (`usage: 2`), test edit & deactivate dialogs.
8. **Documents Batch Export:** Select all 4 approved documents → `Export CSV →`.
9. **Deliveries:** Verify 4 rows, `₹22,690.00` total, download ZIP & individual CSVs, verify Tally disconnected.
10. **Integrations:** Verify live statuses (`CSV export: Available`, `Tally: Not connected`, `MCP: Unavailable`), test Copy API base URL.
11. **Audit Logs:** Test outcome tabs, entity filter, search, pagination, and `DetailDrawer`.
12. **Settings:** Edit display name/timezone/date format, save, refresh page, confirm persistence, restore defaults.
13. **Account Management & Evaluation Lab:** Verify real demo admin (`total: 1`), run 8-check deterministic verification, confirm AI metrics display `—`, and sign out (verify Back button cannot expose protected data).
