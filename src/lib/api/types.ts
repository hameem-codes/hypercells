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

export interface MetaResponse {
  version: string;
  environment: string;
  demo_mode: boolean;
  extraction_mode: 'simulated';
  supported_document_types: string[];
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
  lifecycle_status: string;
  current_revision: number;
  created_at: string;
  updated_at: string;
}

export interface ApprovalListItem {
  id: string;
  document_id: string;
  document_revision_id: string;
  approval_status: string;
  authorized_destination: string;
  requested_at: string;
  decided_at: string | null;
  decision_reason: string | null;
}

export interface DeliveryListItem {
  id: string;
  document_id: string;
  document_revision_id: string;
  approval_id: string;
  destination: string;
  delivery_status: string;
  created_at: string;
  completed_at: string | null;
}

export interface MappingListItem {
  id: string;
  mapping_type: string;
  extracted_source_name: string;
  target_name: string;
  confirmation_source: string;
  is_active: boolean;
  usage_count: number;
  updated_at: string;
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

export interface CollectionResponse<T> {
  items: T[];
  total: number;
}
