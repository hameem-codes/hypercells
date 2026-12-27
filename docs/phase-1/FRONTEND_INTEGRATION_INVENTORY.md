# Hypercells — Frontend Integration Inventory

**Phase:** 1.0 (Repository Preparation, Baseline Verification and Design Protection)
**Baseline Commit:** `28c67c8d97e5fc1df4268bae19e06364f3a6c8b3`
**Development Branch:** `feat/phase-1-prototype`

---

## 1. Routing Architecture (`src/App.tsx`)

Routing uses a **custom `window.location.pathname` + `window.history.pushState` router** inside `src/App.tsx` (no `react-router-dom`).
SPA fallback is configured for Vercel via `vercel.json` (`/(.*)` → `/index.html`).

### Routing Limitations & Phase 1 Considerations
1. **No dynamic URL parameters:** Review Studio only matches `/workspace/documents/review` and `/workspace/documents/INV-2026-001`. Phase 1.5 will need dynamic document ID routing (e.g., `/workspace/documents/:id` or query parameter `?id=...` parsed in `App.tsx`).
2. **No auth route guards:** All `/workspace/*` routes are currently directly accessible via URL without checking a session or token.
3. **No 404 fallback route:** Unknown paths fall through to the landing page (`<main>`).
4. **Landing page links use raw `<a href="/sign-in">`:** Full page reload occurs when entering auth from the landing page (acceptable, since landing page is protected).
5. **Active nav highlighting quirk on Account page:** `AccountPage.tsx` passes `activeNav="settings"` to `WorkspaceLayout`.
6. **Breadcrumb group inconsistency:** `SettingsPage.tsx` omits `breadcrumbGroup` (defaults to `"Workspace"`), while `MappingsPage.tsx` and `AuditLogsPage.tsx` pass `"Management"`; `IntegrationsPage.tsx` also omits it.

---

## 2. Screen-by-Screen Inventory (Auth + 13 Primary Screens)

Status Classification Key: `FUNCTIONAL` | `LOCAL-ONLY` | `HARDCODED` | `PLACEHOLDER` | `MISSING` | `NOT VERIFIED`

| # | Screen | Source Path | Route(s) | Status Summary |
| --- | --- | --- | --- | --- |
| 0 | Landing Page | `src/App.tsx` + `src/components/*.tsx` | `/` (fallback) | **FUNCTIONAL** static marketing page (protected; do not modify). |
| 1 | Authentication (Sign In) | `src/components/auth/SignInPage.tsx` | `/sign-in` | **LOCAL-ONLY / HARDCODED**: `DEMO_EMAIL`/`DEMO_PASSWORD` client-side check with `setTimeout` → navigates to `/workspace/dashboard`. No token/session persisted. |
| 1b | Sign Up | `src/components/auth/SignUpPage.tsx` | `/sign-up` | **LOCAL-ONLY / PLACEHOLDER**: Password strength meter & validation work locally; submit displays "Registration backend is not connected". |
| 1c | Forgot Password | `src/components/auth/ForgotPasswordPage.tsx` | `/forgot-password` | **PLACEHOLDER**: Email check works locally; submit displays "Password recovery backend is not connected". |
| 2 | Dashboard | `src/components/workspace/DashboardPage.tsx`, `DashboardCharts.tsx`, `dashboardData.ts` | `/workspace/dashboard` | **HARDCODED**: All 4 KPI cards, 13-day stacked bar cohorts, status donut, 3 "Needs attention" rows, and `RECENT_DOCS` (5 items) are hardcoded. Chart math/tooltips/navigation are **FUNCTIONAL**. |
| 3 | Upload Documents | `src/components/workspace/UploadDocumentsPage.tsx` | `/workspace/upload` | **LOCAL-ONLY / PLACEHOLDER**: Drag-and-drop, file picker, ext/size validation, duplicate check, remove/clear all work locally. "Process files" displays backend-disconnected notice. "Change company" toggles preview banner. |
| 4 | Documents | `src/components/workspace/DocumentsPage.tsx` | `/workspace/documents` | **HARDCODED / LOCAL-ONLY**: 8 `SAMPLE_DOCS` items; tab counts (`128/4/12/8/102/2`) hardcoded. Search, tabs, type/status filters, checkboxes, quick-preview `DetailDrawer` work locally. Date range select, "Filters" select, column visibility button, and pagination buttons (`1/2/3/‹/›`) are **PLACEHOLDER** / disconnected. Row click navigates to static `/workspace/documents/review`. |
| 5 | Document Review Studio | `src/components/workspace/ReviewStudioPage.tsx` | `/workspace/documents/review`, `/workspace/documents/INV-2026-001` | **HARDCODED / LOCAL-ONLY**: Single fixed invoice `INV-2026-001` ("ABC Enterprises", ₹11,800). Zoom (`60–160%`), mobile pane switch, 4 tabs, and 6 form inputs work in local state (inputs do not recompute financial totals or validation). "View history", "Save draft", "Run validation" show placeholder notices. "Request approval →" is permanently `disabled`. Prev/Next document buttons are disconnected. Mappings tab is a placeholder banner. |
| 6 | Approvals | `src/components/workspace/ApprovalsPage.tsx` | `/workspace/approvals` | **HARDCODED / LOCAL-ONLY**: 6 `REQUESTS` items (all `status: 'Pending'`). Tab counts (`8/96/4`) hardcoded; Approved/Returned tabs show empty preview message. Search, list selection, mobile list→detail flow, Approve/Return `ConfirmDialog` work locally but confirm only displays a placeholder notice. "Approval history ↗" is placeholder; sort/destination filters (`Oldest first ⌄`, `All destinations ⌄`) are non-interactive spans. |
| 7 | Deliveries | `src/components/workspace/DeliveriesPage.tsx` | `/workspace/deliveries` | **HARDCODED / LOCAL-ONLY**: 7 `DELIVERIES` items; tab counts (`102/3/96/1/2`) hardcoded. Search, tabs, destination filter, `MiniBarChart` & `SegmentedBar`, `DetailDrawer` work locally. Date range filter, refresh button, "Export report", mobile action button, and pagination are placeholder/disconnected. |
| 8 | Learned Mappings | `src/components/workspace/MappingsPage.tsx` | `/workspace/mappings` | **HARDCODED / LOCAL-ONLY**: 8 `VENDOR_MAPPINGS`; tab counts (`42/68`) hardcoded. Stock item mappings tab shows backend-required message. Search, status/source filters work locally. "Add mapping", "Edit", and pagination are placeholder/disconnected. |
| 9 | Integrations | `src/components/workspace/IntegrationsPage.tsx` | `/workspace/integrations` | **HARDCODED / PLACEHOLDER**: Static status for Tally (Unavailable preview), CSV export (Available), MCP (Not configured), REST API (Available). MCP/API `DetailDrawer` works locally; copy copies placeholder URL. "Refresh status", "Test connection" (`setTimeout`), and "Configure →" show placeholder notices. |
| 10 | Audit Logs | `src/components/workspace/AuditLogsPage.tsx` | `/workspace/audit-logs` | **HARDCODED / LOCAL-ONLY**: 8 `EVENTS`; total count (`248 events`) hardcoded. Search, category tabs, actor/outcome filters, `DetailDrawer` work locally. Date range filter, "Export logs", and pagination are placeholder/disconnected. |
| 11 | Settings | `src/components/workspace/SettingsPage.tsx` | `/workspace/settings` | **LOCAL-ONLY / PLACEHOLDER**: General form (`workspaceName`, `timezone`, `dateFormat`) tracks `isDirty` and Discard works locally. "Save changes" shows backend-disconnected notice. Other 6 sections show placeholder card. |
| 12 | Account Management | `src/components/workspace/AccountPage.tsx` | `/workspace/account` | **HARDCODED / LOCAL-ONLY**: 3 `MEMBERS` + 1 pending invitation (`accounts@example.com`). Search and role filter work locally. Status filter, "Invite member", row menu (`⋯`), "Resend invite", and other 5 sections are placeholder/disconnected. |
| 13 | Evaluation Lab | `src/components/workspace/EvaluationLabPage.tsx` | `/workspace/evaluation` | **HARDCODED / PLACEHOLDER**: Static metrics (`96.4%`, `89.0%`, `98.0%`, `4.2 s`), 6 accuracy bars, 5 failure counts, 3 `RUNS`, `MiniLineChart`. Tabs switch overview/runs/datasets/failures UI but always render the same runs table; datasets/failures have no dedicated detail table. "New benchmark" shows placeholder notice. |

### Shared Chrome (`WorkspaceLayout.tsx`)
- **Hardcoded workspace selector:** `"ABC Enterprises · Workspace"`
- **Hardcoded account footer:** `"Syed Mateen · Reviewer"`
- **Hardcoded sidebar counter:** `Approvals` badge `count: 8`
- **Hardcoded connection indicator:** `"Tally status unavailable (preview)"`
- **Functional local state:** Sidebar collapse persisted in `localStorage` under `'hc-ws-sidebar-collapsed'`, mobile drawer with Escape/scroll-lock.

---

## 3. Hardcoded Data & Integration Inventory

| Source File | Symbol / Variable | Data Structure | Consumed By | Future Backend Resource | Phase 1 Sub-Phase |
| --- | --- | --- | --- | --- | --- |
| `src/components/auth/SignInPage.tsx` | `DEMO_EMAIL`, `DEMO_PASSWORD` | String literals | SignInPage | `POST /api/v1/auth/login`, `GET /api/v1/auth/me` | Phase 1.2 |
| `src/components/workspace/WorkspaceLayout.tsx` | `WORKSPACE_NAV[3].count` (`8`) | Number literal | All workspace pages | `GET /api/v1/dashboard/summary` (or approvals count) | Phase 1.6 / 1.9 |
| `src/components/workspace/WorkspaceLayout.tsx` | `"ABC Enterprises"`, `"Syed Mateen"` | JSX literals | All workspace pages | Session/workspace context from `/auth/me` | Phase 1.2 |
| `src/components/workspace/dashboardData.ts` | `DASHBOARD_PREVIEW_DATA` | `DashboardPreviewDataset` | DashboardPage, DashboardCharts | `GET /api/v1/dashboard/summary` | Phase 1.9 |
| `src/components/workspace/DashboardPage.tsx` | `RECENT_DOCS` | Array (5 objects) | DashboardPage | `GET /api/v1/documents?limit=5` | Phase 1.9 |
| `src/components/workspace/DashboardPage.tsx` | Attention row counts (`12`, `8`, `2`) | JSX literals | DashboardPage | `GET /api/v1/dashboard/summary` | Phase 1.9 |
| `src/components/workspace/DocumentsPage.tsx` | `SAMPLE_DOCS` | `DocumentRow[]` (8 items) | DocumentsPage | `GET /api/v1/documents` | Phase 1.4 |
| `src/components/workspace/DocumentsPage.tsx` | `LIFECYCLE_TABS` counts (`128/4/12/8/102/2`) | Const tuple | DocumentsPage | `GET /api/v1/documents` (aggregate counts) | Phase 1.4 |
| `src/components/workspace/ReviewStudioPage.tsx` | Fixed JSX + `useState` fields (`INV-2026-001`) | Local state + static JSX | ReviewStudioPage | `GET/PATCH /api/v1/documents/:id`, `POST .../validate`, `POST .../request-approval` | Phase 1.5 |
| `src/components/workspace/ApprovalsPage.tsx` | `REQUESTS`, `VALIDATIONS`, tab counts (`8/96/4`) | `ApprovalRequest[]` (6 items) | ApprovalsPage | `GET /api/v1/approvals`, `POST .../approve`, `POST .../return` | Phase 1.6 |
| `src/components/workspace/DeliveriesPage.tsx` | `DELIVERIES`, `TABS` counts (`102/3/96/1/2`), inline chart data | `DeliveryRow[]` (7 items) | DeliveriesPage | `GET /api/v1/deliveries`, `GET /api/v1/deliveries/:id/csv` | Phase 1.7 |
| `src/components/workspace/MappingsPage.tsx` | `VENDOR_MAPPINGS`, tab counts (`42/68`) | `VendorMapping[]` (8 items) | MappingsPage | `GET/POST/PATCH /api/v1/mappings` | Phase 1.8 |
| `src/components/workspace/IntegrationsPage.tsx` | Static integration cards | JSX literals | IntegrationsPage | `GET /api/v1/integrations/status` | Phase 1.10 |
| `src/components/workspace/AuditLogsPage.tsx` | `EVENTS`, inline chart data, `248 events` | `AuditEvent[]` (8 items) | AuditLogsPage | `GET /api/v1/audit-logs` | Phase 1.9 |
| `src/components/workspace/SettingsPage.tsx` | Local `useState` defaults | String state | SettingsPage | `GET/PATCH /api/v1/settings` | Phase 1.10 |
| `src/components/workspace/AccountPage.tsx` | `MEMBERS`, pending invite literal | Array (3 objects) | AccountPage | `GET /api/v1/account/members` | Phase 1.10 |
| `src/components/workspace/EvaluationLabPage.tsx` | `BARS`, `FAILURES`, `RUNS`, inline metrics | Arrays + JSX literals | EvaluationLabPage | `GET /api/v1/evaluation/summary` | Phase 1.10 |

### Duplicated Data Across Multiple Screens
- **Invoice records (`INV-2026-001`..`008`, `REC-2026-004`):** Duplicated independently across `DashboardPage.tsx`, `DocumentsPage.tsx`, `ReviewStudioPage.tsx`, `ApprovalsPage.tsx`, `DeliveriesPage.tsx`, and `AuditLogsPage.tsx`.
- **Workspace/Company name (`"ABC Enterprises"`):** Hardcoded separately in `WorkspaceLayout.tsx`, `UploadDocumentsPage.tsx`, `ApprovalsPage.tsx`, `DeliveriesPage.tsx`, `MappingsPage.tsx`, `IntegrationsPage.tsx`, `AuditLogsPage.tsx`, `SettingsPage.tsx`, `AccountPage.tsx`.
- **Pending approvals count (`8`):** Hardcoded in `WorkspaceLayout.tsx`, `dashboardData.ts`, `DashboardPage.tsx`, `DocumentsPage.tsx`, and `ApprovalsPage.tsx`.
- **Status/chart counts (`128`, `12`, `8`, `96`, `2`):** Hardcoded across `dashboardData.ts`, `DashboardPage.tsx`, `DocumentsPage.tsx`, `ApprovalsPage.tsx`, and `DeliveriesPage.tsx`.
- **Note on user identity:** `WorkspaceLayout.tsx` shows `Syed Mateen · Reviewer`, while `AccountPage.tsx` lists `Syed Mateen` as `Administrator`.

---

## 4. Phase 1 Integration Readiness & Risks

- **Phase 1.1 (Backend & DB Foundation):** Python `3.14.2` (`py`) and `3.11` (`py -3.11`) are both installed, but `python`/`python3` on PATH hit Microsoft Store stubs. Use `py -3.11 -m venv` (safer wheel compatibility for FastAPI/Pydantic/SQLAlchemy) or explicitly verify Python 3.14 wheels.
- **Phase 1.2 (Auth & Empty Workspace):** Custom router in `App.tsx` needs an auth context + route guard. Must also decide how `"ABC Enterprises"` and `"Syed Mateen"` reflect the authenticated user.
- **Phase 1.3 (Sample Docs & Mock Extraction):** Ensure deterministic extraction output matches `ReviewStudioPage` fields (supplier, GSTIN, invoice number, date, place of supply, doc type, line items, taxable/CGST/SGST/IGST/grand total).
- **Phase 1.4 (Upload & Document Management):** `UploadDocumentsPage` already validates file extensions (`.pdf`, `.jpg`, `.jpeg`, `.png`) and empty files cleanly. Connect `FormData` upload to backend and wire `DocumentsPage` filters/pagination/counts.
- **Phase 1.5 (Review Studio & Financial Validation):** **High Risk:** `ReviewStudioPage` currently renders a hardcoded JSX paper invoice and fixed `INV-2026-001` state. Needs dynamic route param support in `App.tsx`, live line-item editing/totals, real document preview (PDF/image or structured preview), and unlocking `Request approval →` once blocking issues are resolved.
- **Phase 1.6 (Approval Workflow):** `ApprovalsPage` already has `ConfirmDialog` for approve and return-with-reason. Needs state sync with sidebar count badge (`WorkspaceLayout`).
- **Phase 1.7 (Deliveries & CSV Exports):** Wire CSV download (`Content-Disposition: attachment`) directly to approved deliveries' `Download` action and `Export report`.
- **Phase 1.8 (Learned Mappings):** Add create/edit modal/drawer using existing `DetailDrawer`/`ConfirmDialog` primitives; wire stock item mappings tab.
- **Phase 1.9 (Dashboard & Audit Sync):** `DashboardCharts.tsx` and `dashboardData.ts` already handle empty/zero states cleanly (verified by `tests/dashboardData.test.mjs`). Replace `DASHBOARD_PREVIEW_DATA` with API response.
- **Phase 1.10 (Remaining Screens):** Wire Settings save, Account profile/members, Integrations status, and Evaluation Lab preview disclaimers/data.
- **Phase 1.11 (Testing & Demo Prep):** Add `"test"` script to `package.json` (currently missing, though `node tests/dashboardData.test.mjs` works directly in Node 24.11.0). Add linting (ESLint) only if approved by technical lead.
