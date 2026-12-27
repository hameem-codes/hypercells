import type {
  ApiErrorPayload,
  ApprovalDetailResponse,
  ApprovalListParams,
  ApprovalListResponse,
  AuditEventListItem,
  AuditEventListParams,
  AuditEventListResponse,
  AuthSessionResponse,
  DashboardResponse,
  DeliveryDetailResponse,
  DeliveryListParams,
  DeliveryListResponse,
  DocumentDetailResponse,
  DocumentListParams,
  DocumentListResponse,
  DocumentMappingSuggestionResponse,
  EvaluationDatasetResponse,
  EvaluationVerifyResponse,
  ExportBatchResponse,
  HealthResponse,
  IntegrationsListResponse,
  LoginRequest,
  LogoutResponse,
  MappingConfirmationResponse,
  MappingListItem,
  MappingListParams,
  MappingListResponse,
  MetaResponse,
  ReadinessResponse,
  RevisionHistoryItemResponse,
  SaveRevisionRequest,
  UpdateWorkspaceSettingsPayload,
  UploadBatchResponse,
  ValidateDocumentResponse,
  WorkspaceMembersResponse,
  WorkspaceSettingsResponse,
  WorkspaceSummaryResponse,
} from './types';

export const DEFAULT_API_BASE_URL = '/api/v1';
const DEFAULT_TIMEOUT_MS = 10_000;

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  headers?: Record<string, string>;
  body?: unknown;
  formData?: FormData;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface ApiClientConfig {
  baseUrl?: string;
  timeoutMs?: number;
}

function normalizeBaseUrl(raw?: string): string {
  const viteEnv = (import.meta as ImportMeta & { env?: Record<string, unknown> }).env;
  const configured =
    raw ??
    (viteEnv?.VITE_API_BASE_URL ? String(viteEnv.VITE_API_BASE_URL) : DEFAULT_API_BASE_URL);
  return configured.trim().replace(/\/+$/, '') || DEFAULT_API_BASE_URL;
}

export function createApiClient(config: ApiClientConfig = {}) {
  const baseUrl = normalizeBaseUrl(config.baseUrl);
  const defaultTimeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  async function request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = `${baseUrl}${normalizedPath}`;
    const timeoutMs = options.timeoutMs ?? defaultTimeoutMs;

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    const onExternalAbort = () => controller.abort();
    options.signal?.addEventListener('abort', onExternalAbort, { once: true });

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...options.headers,
    };

    let fetchBody: BodyInit | undefined;
    if (options.formData) {
      fetchBody = options.formData;
    } else if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      fetchBody = JSON.stringify(options.body);
    }

    try {
      const response = await fetch(url, {
        method: options.method ?? 'GET',
        headers,
        body: fetchBody,
        credentials: 'include',
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') ?? '';
      const isJson = contentType.includes('application/json');
      const payload = isJson ? ((await response.json()) as unknown) : null;

      if (!response.ok) {
        const errPayload = payload as ApiErrorPayload | null;
        const message =
          errPayload?.error?.message ?? `Request failed with status ${response.status}.`;
        const code = errPayload?.error?.code ?? `http_${response.status}`;
        throw new ApiClientError(message, response.status, code);
      }

      return payload as T;
    } catch (error) {
      if (error instanceof ApiClientError) {
        throw error;
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new ApiClientError('Request timed out or was cancelled.', 0, 'aborted');
      }
      throw new ApiClientError(
        'Unable to reach the Hypercells API service.',
        0,
        'network_error'
      );
    } finally {
      window.clearTimeout(timer);
      options.signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  return {
    baseUrl,
    request,
    getHealth: (signal?: AbortSignal) => request<HealthResponse>('/health', { signal }),
    getReadiness: (signal?: AbortSignal) => request<ReadinessResponse>('/ready', { signal }),
    getMeta: (signal?: AbortSignal) => request<MetaResponse>('/meta', { signal }),
    login: (payload: LoginRequest, signal?: AbortSignal) =>
      request<AuthSessionResponse>('/auth/login', {
        method: 'POST',
        body: payload,
        signal,
      }),
    getMe: (signal?: AbortSignal) => request<AuthSessionResponse>('/auth/me', { signal }),
    logout: (signal?: AbortSignal) =>
      request<LogoutResponse>('/auth/logout', { method: 'POST', signal }),
    getWorkspaceSummary: (signal?: AbortSignal) =>
      request<WorkspaceSummaryResponse>('/workspace/summary', { signal }),
    getWorkspaceSettings: (signal?: AbortSignal) =>
      request<WorkspaceSettingsResponse>('/workspace/settings', { signal }),
    updateWorkspaceSettings: (
      payload: UpdateWorkspaceSettingsPayload,
      signal?: AbortSignal
    ) =>
      request<WorkspaceSettingsResponse>('/workspace/settings', {
        method: 'PATCH',
        body: payload,
        signal,
      }),
    getWorkspaceMembers: (signal?: AbortSignal) =>
      request<WorkspaceMembersResponse>('/workspace/members', { signal }),
    getIntegrations: (signal?: AbortSignal) =>
      request<IntegrationsListResponse>('/integrations', { signal }),
    getEvaluationDataset: (signal?: AbortSignal) =>
      request<EvaluationDatasetResponse>('/evaluation/dataset', { signal }),
    runEvaluationVerify: (signal?: AbortSignal) =>
      request<EvaluationVerifyResponse>('/evaluation/verify', {
        method: 'POST',
        signal,
      }),
    getDocuments: (params: DocumentListParams = {}, signal?: AbortSignal) => {
      const qs = new URLSearchParams();
      if (params.search?.trim()) qs.set('search', params.search.trim());
      if (params.lifecycle_status && params.lifecycle_status !== 'all') {
        qs.set('lifecycle_status', params.lifecycle_status);
      }
      if (params.document_type && params.document_type !== 'all') {
        qs.set('document_type', params.document_type);
      }
      if (params.page) qs.set('page', String(params.page));
      if (params.page_size) qs.set('page_size', String(params.page_size));
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return request<DocumentListResponse>(`/documents${suffix}`, { signal });
    },
    getDocumentDetail: (documentId: string, signal?: AbortSignal) =>
      request<DocumentDetailResponse>(`/documents/${encodeURIComponent(documentId)}`, { signal }),
    saveDocumentRevision: (
      documentId: string,
      payload: SaveRevisionRequest,
      signal?: AbortSignal
    ) =>
      request<DocumentDetailResponse>(`/documents/${encodeURIComponent(documentId)}/revisions`, {
        method: 'POST',
        body: payload,
        signal,
      }),
    validateDocument: (
      documentId: string,
      expectedRevisionNumber: number,
      signal?: AbortSignal
    ) =>
      request<ValidateDocumentResponse>(`/documents/${encodeURIComponent(documentId)}/validate`, {
        method: 'POST',
        body: { expected_revision_number: expectedRevisionNumber },
        signal,
      }),
    getDocumentRevisions: (documentId: string, signal?: AbortSignal) =>
      request<RevisionHistoryItemResponse[]>(
        `/documents/${encodeURIComponent(documentId)}/revisions`,
        { signal }
      ),
    getDocumentContentUrl: (documentId: string) =>
      `${baseUrl}/documents/${encodeURIComponent(documentId)}/content`,
    uploadDocuments: (files: File[], signal?: AbortSignal) => {
      const formData = new FormData();
      files.forEach((file) => formData.append('files', file, file.name));
      return request<UploadBatchResponse>('/documents/upload', {
        method: 'POST',
        formData,
        timeoutMs: 60_000,
        signal,
      });
    },
    getApprovals: (params: ApprovalListParams = {}, signal?: AbortSignal) => {
      const qs = new URLSearchParams();
      if (params.search?.trim()) qs.set('search', params.search.trim());
      if (params.approval_status && params.approval_status !== 'all') {
        qs.set('approval_status', params.approval_status);
      }
      if (params.page) qs.set('page', String(params.page));
      if (params.page_size) qs.set('page_size', String(params.page_size));
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return request<ApprovalListResponse>(`/approvals${suffix}`, { signal });
    },
    getApprovalDetail: (approvalId: string, signal?: AbortSignal) =>
      request<ApprovalDetailResponse>(`/approvals/${encodeURIComponent(approvalId)}`, { signal }),
    requestApproval: (
      documentId: string,
      payload: {
        expected_revision_number: number;
        destination: string;
        expected_validation_run_id?: string | null;
      },
      signal?: AbortSignal
    ) =>
      request<ApprovalDetailResponse>(
        `/documents/${encodeURIComponent(documentId)}/approval-requests`,
        { method: 'POST', body: payload, signal }
      ),
    approveRequest: (
      approvalId: string,
      payload: {
        expected_revision_number: number;
        expected_validation_run_id?: string | null;
        acknowledge_warnings: boolean;
        acknowledged_warning_codes: string[];
      },
      signal?: AbortSignal
    ) =>
      request<ApprovalDetailResponse>(`/approvals/${encodeURIComponent(approvalId)}/approve`, {
        method: 'POST',
        body: payload,
        signal,
      }),
    returnRequest: (
      approvalId: string,
      payload: { expected_revision_number: number; reason: string },
      signal?: AbortSignal
    ) =>
      request<ApprovalDetailResponse>(`/approvals/${encodeURIComponent(approvalId)}/return`, {
        method: 'POST',
        body: payload,
        signal,
      }),
    createExport: (
      payload: {
        destination: string;
        documents: Array<{ document_id: string; expected_revision_number: number }>;
      },
      signal?: AbortSignal
    ) =>
      request<ExportBatchResponse>('/deliveries/exports', {
        method: 'POST',
        body: payload,
        timeoutMs: 60_000,
        signal,
      }),
    getDeliveries: (params: DeliveryListParams = {}, signal?: AbortSignal) => {
      const qs = new URLSearchParams();
      if (params.search?.trim()) qs.set('search', params.search.trim());
      if (params.delivery_status && params.delivery_status !== 'all') {
        qs.set('delivery_status', params.delivery_status);
      }
      if (params.page) qs.set('page', String(params.page));
      if (params.page_size) qs.set('page_size', String(params.page_size));
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return request<DeliveryListResponse>(`/deliveries${suffix}`, { signal });
    },
    getDeliveryDetail: (deliveryId: string, signal?: AbortSignal) =>
      request<DeliveryDetailResponse>(`/deliveries/${encodeURIComponent(deliveryId)}`, { signal }),
    retryDelivery: (deliveryId: string, signal?: AbortSignal) =>
      request<ExportBatchResponse>(`/deliveries/${encodeURIComponent(deliveryId)}/retry`, {
        method: 'POST',
        signal,
      }),
    getArtifactDownloadUrl: (exportBatchId: string, artifactId: string) =>
      `${baseUrl}/exports/${encodeURIComponent(exportBatchId)}/artifacts/${encodeURIComponent(
        artifactId
      )}/download`,
    getMappings: (params: MappingListParams = {}, signal?: AbortSignal) => {
      const qs = new URLSearchParams();
      if (params.search?.trim()) qs.set('search', params.search.trim());
      if (params.mapping_type) qs.set('mapping_type', params.mapping_type);
      if (typeof params.is_active === 'boolean') qs.set('is_active', String(params.is_active));
      if (params.page) qs.set('page', String(params.page));
      if (params.page_size) qs.set('page_size', String(params.page_size));
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return request<MappingListResponse>(`/mappings${suffix}`, { signal });
    },
    updateMapping: (
      mappingId: string,
      payload: { expected_version: number; target_ledger: string },
      signal?: AbortSignal
    ) =>
      request<MappingListItem>(`/mappings/${encodeURIComponent(mappingId)}`, {
        method: 'PATCH',
        body: payload,
        signal,
      }),
    deactivateMapping: (
      mappingId: string,
      expectedVersion: number,
      signal?: AbortSignal
    ) =>
      request<MappingListItem>(`/mappings/${encodeURIComponent(mappingId)}/deactivate`, {
        method: 'POST',
        body: { expected_version: expectedVersion },
        signal,
      }),
    getDocumentMappingSuggestions: (documentId: string, signal?: AbortSignal) =>
      request<DocumentMappingSuggestionResponse>(
        `/documents/${encodeURIComponent(documentId)}/mapping-suggestions`,
        { signal }
      ),
    confirmDocumentMapping: (
      documentId: string,
      payload: {
        expected_revision_number: number;
        mapping_type: 'vendor';
        target_ledger: string;
        existing_mapping_id?: string | null;
      },
      signal?: AbortSignal
    ) =>
      request<MappingConfirmationResponse>(
        `/documents/${encodeURIComponent(documentId)}/mapping-confirmations`,
        { method: 'POST', body: payload, signal }
      ),
    getDashboard: (days = 14, signal?: AbortSignal) =>
      request<DashboardResponse>(`/workspace/dashboard?days=${days}`, { signal }),
    getAuditEvents: (params: AuditEventListParams = {}, signal?: AbortSignal) => {
      const qs = new URLSearchParams();
      if (params.search?.trim()) qs.set('search', params.search.trim());
      if (params.action?.trim()) qs.set('action', params.action.trim());
      if (params.entity_type?.trim()) qs.set('entity_type', params.entity_type.trim());
      if (params.outcome && params.outcome !== 'all') qs.set('outcome', params.outcome);
      if (params.page) qs.set('page', String(params.page));
      if (params.page_size) qs.set('page_size', String(params.page_size));
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return request<AuditEventListResponse>(`/audit-events${suffix}`, { signal });
    },
    getAuditEventDetail: (eventId: string, signal?: AbortSignal) =>
      request<AuditEventListItem>(`/audit-events/${encodeURIComponent(eventId)}`, { signal }),
  };
}

export const apiClient = createApiClient();
