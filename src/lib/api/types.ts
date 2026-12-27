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
