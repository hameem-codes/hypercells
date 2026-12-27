import React, { useEffect, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { IntegrationItemResponse, IntegrationsListResponse } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';
import {
  formatIntegrationStatus,
  integrationStatusDot,
} from '../../lib/workspace/helpers';

interface IntegrationsPageProps {
  onNavigate: (path: string) => void;
}

const ICON_TEXT: Record<string, string> = {
  tally: 'T',
  csv_export: 'CSV',
  extraction_provider: 'EX',
  validation_engine: 'VAL',
  approvals: 'APR',
  learned_mappings: 'MAP',
  mcp: 'MCP',
  rest_api: '</>',
};

export const IntegrationsPage: React.FC<IntegrationsPageProps> = ({
  onNavigate,
}) => {
  const { company, handleUnauthorized } = useAuth();
  const [data, setData] = useState<IntegrationsListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    apiClient
      .getIntegrations(controller.signal)
      .then((res) => setData(res))
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiClientError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : 'Backend unreachable — unable to verify integration status.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [handleUnauthorized]);

  const items = data?.integrations ?? [];
  const coreItems = items.filter((i) => i.category !== 'developer');
  const devItems = items.filter((i) => i.category === 'developer');

  const renderRow = (item: IntegrationItemResponse) => (
    <div key={item.id} className="hc-integ-row">
      <div className="hc-integ-row__icon" aria-hidden="true">
        {ICON_TEXT[item.id] ?? 'INT'}
      </div>
      <div className="hc-integ-row__body">
        <div className="hc-integ-row__title">{item.name}</div>
        <div className="hc-integ-row__desc">{item.description}</div>
        <div className="hc-integ-row__meta">{item.meta}</div>
        {item.id === 'csv_export' && item.available && (
          <div style={{ display: 'flex', gap: 12, marginTop: 6 }}>
            <button
              type="button"
              className="hc-ws-action-link"
              onClick={() => onNavigate('/workspace/deliveries')}
            >
              View deliveries →
            </button>
            <button
              type="button"
              className="hc-ws-action-link"
              onClick={() => onNavigate('/workspace/documents')}
            >
              Approved documents →
            </button>
          </div>
        )}
        {item.id === 'rest_api' && item.available && (
          <div style={{ display: 'flex', gap: 12, marginTop: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="hc-ws-action-link"
              onClick={async () => {
                const text = `${window.location.origin}${item.api_prefix ?? '/api/v1'}`;
                try {
                  await navigator.clipboard.writeText(text);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                } catch {
                  setCopied(false);
                }
              }}
            >
              {copied ? 'Copied base URL' : 'Copy API base URL'}
            </button>
            {item.api_docs_url && (
              <a
                href={item.api_docs_url}
                target="_blank"
                rel="noreferrer"
                className="hc-ws-action-link"
              >
                OpenAPI docs ↗
              </a>
            )}
          </div>
        )}
      </div>
      <div className="hc-integ-row__status">
        <span className="hc-ws-status">
          <span className={`hc-ws-dot hc-ws-dot--${integrationStatusDot(item.status)}`} />
          <span>{formatIntegrationStatus(item.status)}</span>
        </span>
      </div>
    </div>
  );

  return (
    <WorkspaceLayout
      activeNav="integrations"
      breadcrumb="Integrations"
      breadcrumbGroup="Management"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Integrations</h1>
        </div>
      </div>

      <section className="hc-upload-company" aria-label="Accounting company">
        <div>
          <div className="hc-upload-company__label">Accounting company</div>
          <div className="hc-upload-company__name">
            {data?.company_name ?? company?.name ?? 'Workspace'}
          </div>
        </div>
        <span className="hc-appr-count">
          {error ? 'Backend unreachable' : loading ? 'Checking…' : 'Local prototype'}
        </span>
      </section>

      {error && (
        <div className="hc-upload-error-banner" role="alert">
          {error}
        </div>
      )}

      <section className="hc-integ-group" aria-labelledby="integ-dest-title">
        <div className="hc-integ-group__head">
          <h2 id="integ-dest-title" className="hc-ws-card__title">
            Accounting destinations &amp; workflow
          </h2>
        </div>

        <div className="hc-ws-card hc-integ-list">
          {loading ? (
            <div className="hc-docs-empty">Checking capability status…</div>
          ) : (
            coreItems.map(renderRow)
          )}
        </div>
      </section>

      <section className="hc-integ-group" aria-labelledby="integ-dev-title">
        <div className="hc-integ-group__head">
          <h2 id="integ-dev-title" className="hc-ws-card__title">
            Developer access
          </h2>
        </div>

        <div className="hc-ws-card hc-integ-list">
          {loading ? (
            <div className="hc-docs-empty">Checking developer capabilities…</div>
          ) : (
            devItems.map(renderRow)
          )}
        </div>
      </section>

      <div className="hc-dash-meta">
        <span>
          Live capability status from backend · Tally posting, MCP, real OCR/AI, and XLSX remain deferred to Phase 2.
        </span>
        <button
          type="button"
          className="hc-ws-action-link"
          onClick={() => onNavigate('/workspace/audit-logs')}
        >
          View audit logs ↗
        </button>
      </div>
    </WorkspaceLayout>
  );
};
