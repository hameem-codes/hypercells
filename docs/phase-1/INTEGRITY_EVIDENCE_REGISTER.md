# Hypercells — Requirement-to-Test Integrity Evidence Register (Phases 1.5–1.9)

| Domain | Requirement | Implementation | Verified Test |
| --- | --- | --- | --- |
| Financial | Exact paise / scaled qty / bps arithmetic | `backend/app/services/validation/calculations.py` | `test_exports_phase17.py::test_exact_serialization_and_formula_injection_protection` |
| Financial | Indian FY (`Apr 1 – Mar 31`) duplicate detection | `backend/app/services/validation/engine.py::_indian_financial_year` | `test_approvals_phase16.py::test_indian_financial_year_helper` |
| Financial | Clean receipt persists `VALIDATION_PASSED` info row | `backend/app/services/validation/engine.py` | `test_approvals_phase16.py::test_full_four_document_approval_return_resubmit_and_guard` |
| Approval | Revision-bound request, warning ack, return w/ reason | `backend/app/services/approval_service.py` | `test_approvals_phase16.py::test_full_four_document_approval_return_resubmit_and_guard` |
| Approval | Pending supersession & approved invalidation | `backend/app/services/approval_service.py::invalidate_approvals_for_new_revision` | `test_approvals_phase16.py::test_editing_pending_and_approved_revisions_invalidates_authorization` |
| Approval | Production self-approval fails closed | `backend/app/services/approval_service.py::_check_approval_permission` | `test_approvals_phase16.py::test_self_approval_blocked_in_production_and_cross_company_isolation` |
| Approval | Concurrent duplicate requests & approve-vs-return | Atomic `UPDATE` guards in `approval_service.py` | `test_approvals_phase16.py::test_concurrent_approval_requests_and_approve_vs_return` |
| Export | Unapproved/unsupported rejection, ZIP/CSV/manifest | `backend/app/services/export_service.py` | `test_exports_phase17.py::test_four_document_csv_export_idempotency_downloads_and_restart` |
| Export | Formula-injection protection | `export_service.py::sanitize_csv_text` | `test_exports_phase17.py::test_exact_serialization_and_formula_injection_protection` |
| Export | Generation failure rollback & historical preservation | `export_service.py::create_csv_export` | `test_exports_phase17.py::test_stale_approval_historical_export_isolation_and_failure_cleanup` |
| Export | Concurrent export idempotency | DB unique constraints + `IntegrityError` handling | `test_exports_phase17.py::test_concurrent_export_idempotency` |
| Mappings | GSTIN-first normalization & name fallback | `backend/app/services/mapping_service.py` | `test_mappings_phase18.py::test_deterministic_vendor_identity_normalization` |
| Mappings | Human confirmation, deduped usage, restart | `mapping_service.py` + `MappingUsage` | `test_mappings_phase18.py::test_full_vendor_mapping_workflow_reuse_and_restart` |
| Mappings | Deactivation, isolation, concurrent confirmation | `mapping_service.py` | `test_mappings_phase18.py::test_mapping_deactivation_company_isolation_and_concurrency` |
| Dashboard | Empty, lifecycle, financials, audit & restart | `backend/app/services/dashboard_service.py` | `test_dashboard_audit_phase19.py::test_dashboard_empty_lifecycle_financials_audit_and_restart` |
| Dashboard | Historical vs current exported & isolation | `dashboard_service.py` + `routes/audit.py` | `test_dashboard_audit_phase19.py::test_historical_vs_current_exported_and_company_isolation` |
| Exports | Concurrent duplicate uploads | `ingestion.py` + DB unique `(company_id, file_sha256)` | `test_ingestion_phase14.py` |
| Validation | Round-off & non-double-counted charges | `backend/app/services/validation/calculations.py` | Documented as `other_charges_paise` (separate round-off column deferred) |
| Concurrency | Approval vs revision / validation / export races | Optimistic `expected_revision_number` + conditional atomic `UPDATE` | `test_approvals_phase16.py::test_concurrent_approval_requests_and_approve_vs_return`, `test_exports_phase17.py::test_concurrent_export_idempotency` |
| Migration | Populated DB additive migration preservation | `backend/app/db/init_db.py::_migrate_phase14..18_columns` | Idempotent `ALTER TABLE` verified across populated temporary DBs in Phases 1.4–1.8 |
| Recovery | Interrupted export cleanup | `export_service.py::create_csv_export` rollback & unlink | `test_exports_phase17.py::test_stale_approval_historical_export_isolation_and_failure_cleanup` |
