export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

export interface HealthResponse {
  app_name: string;
  version: string;
  status: 'ok';
}

export interface ReadinessChecks {
  database: 'ok' | 'unavailable';
  storage: 'ok' | 'unavailable';
}

export interface ReadinessResponse {
  status: 'ready' | 'unavailable';
  checks: ReadinessChecks;
}

export interface FeatureAvailability {
  authentication: boolean;
  document_upload: boolean;
  mock_extraction: boolean;
  validation: boolean;
  approvals: boolean;
  csv_export: boolean;
  learned_mappings: boolean;
  tally_integration: boolean;
  mcp_integration: boolean;
}

export interface UploadLimits {
  max_file_size_bytes: number;
  max_files_per_batch: number;
  max_batch_size_bytes: number;
  supported_extensions: string[];
}

export interface MetaResponse {
  version: string;
  environment: string;
  demo_mode: boolean;
  extraction_mode: 'simulated';
  mock_provider_ready: boolean;
  supported_document_types: string[];
  upload_limits: UploadLimits;
  features: FeatureAvailability;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UserPublic {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface CompanyPublic {
  id: string;
  name: string;
}

export interface AuthSessionResponse {
  user: UserPublic;
  company: CompanyPublic;
}

export interface LogoutResponse {
  status: string;
}

export interface WorkspaceSummaryResponse {
  total_documents: number;
  uploaded_documents: number;
  processing_documents: number;
  needs_review_documents: number;
  validated_documents: number;
  pending_approvals: number;
  approved_documents: number;
  exported_documents: number;
  failed_documents: number;
  deliveries: number;
  learned_mappings: number;
}

export interface WorkspaceSettingsResponse {
  company_id: string;
  company_name: string;
  timezone: string;
  date_format: string;
  currency: string;
  updated_at: string;
}

export interface DocumentListItem {
  id: string;
  document_ref: string;
  original_filename: string;
  document_type: string;
  supplier_name: string | null;
  reference_number: string | null;
  document_date: string | null;
  lifecycle_status: string;
  extraction_outcome: string | null;
  extraction_source: string | null;
  grand_total_paise: number | null;
  currency: string | null;
  current_revision: number;
  failure_code: string | null;
  failure_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentLineItemResponse {
  id: string;
  line_position: number;
  description: string;
  hsn_sac: string | null;
  quantity_scaled: number;
  unit: string | null;
  unit_price_paise: number;
  discount_paise: number | null;
  taxable_amount_paise: number;
  tax_rate_bps: number | null;
  cgst_paise: number | null;
  sgst_paise: number | null;
  igst_paise: number | null;
  line_total_paise: number;
}

export interface DocumentRevisionResponse {
  id: string;
  revision_number: number;
  parent_revision_id: string | null;
  revision_origin: string | null;
  change_note: string | null;
  supplier_name: string | null;
  supplier_gstin: string | null;
  supplier_state: string | null;
  reference_number: string | null;
  document_date: string | null;
  place_of_supply: string | null;
  currency: string;
  taxable_amount_paise: number | null;
  cgst_paise: number | null;
  sgst_paise: number | null;
  igst_paise: number | null;
  other_charges_paise: number | null;
  grand_total_paise: number | null;
  extraction_source: string;
  created_at: string;
  line_items: DocumentLineItemResponse[];
}

export interface ValidationFindingResponse {
  code: string;
  severity: string;
  outcome: string;
  message: string;
  related_field: string | null;
  line_item_position: number | null;
  expected_value: string | null;
  actual_value: string | null;
  difference_value: string | null;
  blocking: boolean;
}

export interface ValidationSummaryResponse {
  run_id: string | null;
  ruleset_version: string | null;
  outcome: 'passed' | 'passed_with_warnings' | 'failed' | 'not_validated';
  blocking_error_count: number;
  warning_count: number;
  validated_at: string | null;
}

export interface CalculatedTotalsResponse {
  line_taxable_sum_paise: number;
  line_cgst_sum_paise: number;
  line_sgst_sum_paise: number;
  line_igst_sum_paise: number;
  line_total_sum_paise: number;
  expected_grand_total_paise: number;
  gst_treatment: string;
}

export interface ValidateDocumentResponse {
  document_id: string;
  revision_id: string;
  revision_number: number;
  lifecycle_status: string;
  validation: ValidationSummaryResponse;
  calculated_totals: CalculatedTotalsResponse;
  findings: ValidationFindingResponse[];
}

export interface RevisionHistoryItemResponse {
  id: string;
  revision_number: number;
  parent_revision_id: string | null;
  revision_origin: string | null;
  extraction_source: string;
  change_note: string | null;
  created_by_name: string | null;
  created_at: string;
  supplier_name: string | null;
  reference_number: string | null;
  grand_total_paise: number | null;
  validation_outcome: string | null;
  blocking_error_count: number;
  warning_count: number;
}

export interface EditableLineItemInput {
  line_position: number;
  description: string;
  hsn_sac: string | null;
  quantity_scaled: number;
  unit: string | null;
  unit_price_paise: number;
  discount_paise: number | null;
  taxable_amount_paise: number;
  tax_rate_bps: number | null;
  cgst_paise: number | null;
  sgst_paise: number | null;
  igst_paise: number | null;
  line_total_paise: number;
}

export interface SaveRevisionRequest {
  expected_revision_number: number;
  document_type?: string | null;
  supplier_name?: string | null;
  supplier_gstin?: string | null;
  supplier_state?: string | null;
  reference_number?: string | null;
  document_date?: string | null;
  place_of_supply?: string | null;
  currency?: string | null;
  taxable_amount_paise?: number | null;
  cgst_paise?: number | null;
  sgst_paise?: number | null;
  igst_paise?: number | null;
  other_charges_paise?: number | null;
  grand_total_paise?: number | null;
  line_items: EditableLineItemInput[];
  change_note?: string | null;
}

export interface DocumentDetailResponse {
  id: string;
  document_ref: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  document_type: string;
  lifecycle_status: string;
  extraction_outcome: string | null;
  extraction_source: string | null;
  current_revision: number;
  failure_code: string | null;
  failure_message: string | null;
  created_at: string;
  updated_at: string;
  revision: DocumentRevisionResponse | null;
  validation_summary: ValidationSummaryResponse | null;
  validation_findings: ValidationFindingResponse[];
}

export interface DocumentListResponse {
  items: DocumentListItem[];
  total: number;
  page: number;
  page_size: number;
  status_counts: Record<string, number>;
}

export interface DocumentListParams {
  search?: string;
  lifecycle_status?: string;
  document_type?: string;
  page?: number;
  page_size?: number;
}

export interface UploadFileOutcomeResponse {
  filename: string;
  outcome: 'accepted' | 'duplicate' | 'rejected' | 'failed';
  document_id: string | null;
  document_reference: string | null;
  status: string | null;
  extraction_outcome: string | null;
  error_code: string | null;
  message: string | null;
}

export interface UploadSummaryResponse {
  accepted: number;
  duplicates: number;
  rejected: number;
  failed: number;
}

export interface UploadBatchResponse {
  items: UploadFileOutcomeResponse[];
  summary: UploadSummaryResponse;
}

export interface ApprovalListItemResponse {
  id: string;
  document_id: string;
  document_ref: string;
  original_filename: string;
  document_type: string;
  supplier_name: string | null;
  reference_number: string | null;
  document_revision_id: string;
  revision_number: number;
  grand_total_paise: number | null;
  currency: string;
  destination: string;
  approval_status: 'pending' | 'approved' | 'returned' | 'invalidated';
  is_current_revision: boolean;
  is_export_authorized: boolean;
  warning_count: number;
  warnings_acknowledged: boolean;
  requested_by_name: string | null;
  requested_at: string;
  decided_by_name: string | null;
  decided_at: string | null;
  decision_reason: string | null;
  invalidated_at: string | null;
  invalidation_reason: string | null;
}

export interface ApprovalListResponse {
  items: ApprovalListItemResponse[];
  total: number;
  page: number;
  page_size: number;
  status_counts: Record<string, number>;
}

export interface ApprovalWarningItem {
  code: string;
  message: string;
  related_field: string | null;
}

export interface ApprovalDetailResponse {
  id: string;
  company_id: string;
  document_id: string;
  document_ref: string;
  original_filename: string;
  document_type: string;
  document_lifecycle_status: string;
  document_revision_id: string;
  revision_number: number;
  is_current_revision: boolean;
  destination: string;
  approval_status: 'pending' | 'approved' | 'returned' | 'invalidated';
  validation_run_id: string | null;
  ruleset_version: string | null;
  warning_count: number;
  warnings: ApprovalWarningItem[];
  warnings_acknowledged: boolean;
  acknowledged_warning_codes: string[];
  acknowledged_at: string | null;
  requested_by_name: string | null;
  requested_at: string;
  decided_by_name: string | null;
  decided_at: string | null;
  decision_reason: string | null;
  invalidated_at: string | null;
  invalidation_reason: string | null;
  is_export_authorized: boolean;
  can_approve: boolean;
  can_return: boolean;
  revision: {
    id: string;
    revision_number: number;
    supplier_name: string | null;
    supplier_gstin: string | null;
    reference_number: string | null;
    document_date: string | null;
    place_of_supply: string | null;
    currency: string;
    taxable_amount_paise: number | null;
    cgst_paise: number | null;
    sgst_paise: number | null;
    igst_paise: number | null;
    other_charges_paise: number | null;
    grand_total_paise: number | null;
    extraction_source: string;
  };
}

export interface ApprovalListParams {
  search?: string;
  approval_status?: string;
  page?: number;
  page_size?: number;
}

export interface ExportArtifactResponse {
  id: string;
  export_batch_id: string;
  artifact_type: string;
  filename: string;
  content_type: string;
  sha256: string;
  size_bytes: number;
  record_count: number;
  download_url: string;
  created_at: string;
}

export interface DeliveryDocumentSummary {
  delivery_id: string;
  document_id: string;
  document_ref: string;
  document_type: string;
  supplier_name: string | null;
  revision_id: string;
  revision_number: number;
  approval_id: string;
  destination: string;
  exported_amount_paise: number | null;
  currency: string | null;
  delivery_status: string;
  reused: boolean;
}

export interface ExportBatchResponse {
  export_batch_id: string;
  destination: string;
  status: string;
  document_count: number;
  reused_count: number;
  deliveries: DeliveryDocumentSummary[];
  artifacts: ExportArtifactResponse[];
  created_at: string;
  completed_at: string | null;
}

export interface DeliveryListItem {
  id: string;
  export_batch_id: string | null;
  document_id: string;
  document_ref: string;
  original_filename: string;
  document_type: string;
  supplier_name: string | null;
  reference_number: string | null;
  document_revision_id: string;
  revision_number: number;
  is_current_revision: boolean;
  approval_id: string;
  destination: string;
  delivery_status: 'pending' | 'processing' | 'exported' | 'failed';
  exported_amount_paise: number | null;
  currency: string | null;
  export_sha256: string | null;
  export_size_bytes: number | null;
  attempt_count: number;
  created_at: string;
  completed_at: string | null;
  error_details: string | null;
  artifacts: ExportArtifactResponse[];
}

export interface DeliveryListResponse {
  items: DeliveryListItem[];
  total: number;
  page: number;
  page_size: number;
  status_counts: Record<string, number>;
}

export interface DeliveryDetailResponse extends DeliveryListItem {
  requested_by_name: string | null;
  can_retry: boolean;
  revision_snapshot: Record<string, unknown>;
}

export interface DeliveryListParams {
  search?: string;
  delivery_status?: string;
  page?: number;
  page_size?: number;
}

export interface MappingListItem {
  id: string;
  mapping_type: string;
  normalized_source_identity: string;
  extracted_source_name: string;
  supplier_gstin: string | null;
  target_name: string;
  confirmation_source: string;
  confirmed_by_name: string | null;
  source_document_id: string | null;
  source_revision_id: string | null;
  is_active: boolean;
  usage_count: number;
  last_used_at: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface MappingListResponse {
  items: MappingListItem[];
  total: number;
  page: number;
  page_size: number;
  counts: Record<string, number>;
}

export interface MappingListParams {
  search?: string;
  mapping_type?: 'vendor' | 'stock_item';
  is_active?: boolean;
  page?: number;
  page_size?: number;
}

export interface DocumentMappingSuggestionResponse {
  document_id: string;
  document_revision_id: string;
  revision_number: number;
  supplier_name: string | null;
  supplier_gstin: string | null;
  normalized_source_identity: string | null;
  mapping_status: 'no_mapping' | 'suggested' | 'confirmed_for_document' | 'identity_missing';
  match_method: 'exact_gstin' | 'normalized_name' | 'none';
  match_label: string;
  existing_mapping_id: string | null;
  suggested_ledger: string | null;
  confirmed_ledger_for_document: string | null;
  confirmation_required: boolean;
  usage_count: number;
  is_synthetic_gstin: boolean;
}

export interface MappingConfirmationResponse {
  mapping: MappingListItem;
  suggestion: DocumentMappingSuggestionResponse;
  created_mapping: boolean;
  recorded_new_usage: boolean;
}

export interface AuditEventListItem {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  actor_user_id: string | null;
  actor_name: string | null;
  outcome: string;
  event_metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface AuditEventListResponse {
  items: AuditEventListItem[];
  total: number;
  page: number;
  page_size: number;
  outcome_counts: Record<string, number>;
}

export interface AuditEventListParams {
  search?: string;
  action?: string;
  entity_type?: string;
  outcome?: string;
  page?: number;
  page_size?: number;
}

export interface DashboardResponse {
  summary: WorkspaceSummaryResponse;
  lifecycle_distribution: Array<{ status: string; count: number }>;
  financial_summary: {
    currency: string;
    validated_paise: number;
    approved_unexported_paise: number;
    exported_current_paise: number;
    invoice_exported_current_paise: number;
    receipt_exported_current_paise: number;
    historical_delivered_paise: number;
  };
  needs_attention: Array<{
    document_id: string;
    document_ref: string;
    supplier_name: string | null;
    lifecycle_status: string;
    reason: string;
    timestamp: string;
    route: string;
  }>;
  recent_documents: Array<{
    id: string;
    document_ref: string;
    original_filename: string;
    document_type: string;
    supplier_name: string | null;
    current_revision: number;
    lifecycle_status: string;
    grand_total_paise: number | null;
    created_at: string;
    route: string;
  }>;
  activity_series: Array<{
    date: string;
    uploaded: number;
    validated: number;
    approved: number;
    exported: number;
  }>;
  available_processing_metrics: Record<string, number> | null;
  generated_at: string;
}

export interface CollectionResponse<T> {
  items: T[];
  total: number;
}

export interface IntegrationItemResponse {
  id: string;
  name: string;
  category: string;
  status: string;
  connection_status: string;
  description: string;
  available: boolean;
  supported_operations: string[];
  meta: string;
  api_prefix?: string;
  api_docs_url?: string | null;
}

export interface IntegrationsListResponse {
  company_id: string;
  company_name: string;
  extraction_mode: string;
  database_available: boolean;
  storage_available: boolean;
  integrations: IntegrationItemResponse[];
  unavailable_capabilities: string[];
}

export interface WorkspaceMemberItem {
  id: string;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

export interface WorkspaceMembersResponse {
  company_id: string;
  company_name: string;
  items: WorkspaceMemberItem[];
  total: number;
  pending_invitations: number;
}

export interface UpdateWorkspaceSettingsPayload {
  company_name?: string;
  timezone?: string;
  date_format?: string;
  currency?: string;
}

export interface EvaluationDatasetResponse {
  dataset_version: string;
  extraction_mode: string;
  total_samples: number;
  invoice_count: number;
  receipt_count: number;
  pdf_count: number;
  jpeg_count: number;
  intentional_discrepancy_count: number;
  ai_metrics: Record<string, number | null>;
  note: string;
}

export interface EvaluationVerifyCheck {
  check: string;
  passed: boolean;
  detail: string;
}

export interface EvaluationVerifyResponse {
  verification_mode: string;
  overall_result: 'passed' | 'failed';
  started_at: string;
  completed_at: string;
  duration_ms: number;
  passed_count: number;
  failed_count: number;
  checks: EvaluationVerifyCheck[];
  ai_metrics: Record<string, number | null>;
  note: string;
}
