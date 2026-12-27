# Hypercells — Complete 13-Screen Functionality Register (Phase 1.10)

| # | Screen | Source | Status | Deferred / Unavailable |
| --- | --- | --- | --- | --- |
| 1 | Login | `src/components/auth/LoginPage.tsx` | **FUNCTIONAL** | Password reset, SSO, public signup |
| 2 | Dashboard | `src/components/workspace/DashboardPage.tsx` | **FUNCTIONAL** | Real OCR/AI processing time metrics (`null`) |
| 3 | Upload Documents | `src/components/workspace/UploadDocumentsPage.tsx` | **FUNCTIONAL** | Real OCR/AI extraction |
| 4 | Documents | `src/components/workspace/DocumentsPage.tsx` | **FUNCTIONAL** (incl. batch CSV export) | XLSX export |
| 5 | Review Studio | `src/components/workspace/ReviewStudioPage.tsx` | **FUNCTIONAL** (incl. validation, revisions, approval request, vendor mapping) | Stock-item mapping |
| 6 | Approvals | `src/components/workspace/ApprovalsPage.tsx` | **FUNCTIONAL** (incl. `Export CSV →`) | Multi-approver RBAC workflow |
| 7 | Deliveries | `src/components/workspace/DeliveriesPage.tsx` | **FUNCTIONAL** (ZIP/CSV downloads, retry) | Tally posting, XLSX |
| 8 | Learned Mappings | `src/components/workspace/MappingsPage.tsx` | **FUNCTIONAL** (vendor CRUD/deactivate) | Stock-item mappings |
| 9 | Integrations | `src/components/workspace/IntegrationsPage.tsx` | **FUNCTIONAL** (live `/integrations`) | Tally, MCP connections |
| 10 | Audit Logs | `src/components/workspace/AuditLogsPage.tsx` | **FUNCTIONAL** (filters, pagination, drawer) | Cryptographic tamper-proofing |
| 11 | Settings | `src/components/workspace/SettingsPage.tsx` | **FUNCTIONAL** (General persisted) | Non-General advanced tabs |
| 12 | Account Management | `src/components/workspace/AccountPage.tsx` | **FUNCTIONAL** (live member list, profile read-only) | Invitations, role editor, session revoke UI |
| 13 | Evaluation Lab | `src/components/workspace/EvaluationLabPage.tsx` | **FUNCTIONAL** (deterministic fixture verification) | Real AI/OCR benchmark metrics (`—`) |
