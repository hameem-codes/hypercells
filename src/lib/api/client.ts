import type {
  ApiErrorPayload,
  ApprovalListItem,
  AuditEventListItem,
  AuthSessionResponse,
  CollectionResponse,
  DeliveryListItem,
  DocumentListItem,
  HealthResponse,
  LoginRequest,
  LogoutResponse,
  MappingListItem,
  MetaResponse,
  ReadinessResponse,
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
    getDocuments: (signal?: AbortSignal) =>
      request<CollectionResponse<DocumentListItem>>('/documents', { signal }),
    getApprovals: (signal?: AbortSignal) =>
      request<CollectionResponse<ApprovalListItem>>('/approvals', { signal }),
    getDeliveries: (signal?: AbortSignal) =>
      request<CollectionResponse<DeliveryListItem>>('/deliveries', { signal }),
    getMappings: (signal?: AbortSignal) =>
      request<CollectionResponse<MappingListItem>>('/mappings', { signal }),
    getAuditEvents: (signal?: AbortSignal) =>
      request<CollectionResponse<AuditEventListItem>>('/audit-events', { signal }),
  };
}

export const apiClient = createApiClient();
