import React, { useEffect, useMemo, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { AuditEventListItem } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';

interface AuditLogsPageProps {
  onNavigate: (path: string) => void;
}

export const AuditLogsPage: React.FC<AuditLogsPageProps> = ({ onNavigate }) => {
  const { company, handleUnauthorized } = useAuth();
  const [events, setEvents] = useState<AuditEventListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiClient
      .getAuditEvents()
      .then((res) => {
        if (!active) return;
        setEvents(res.items);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load audit events.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [handleUnauthorized]);

  const filtered = useMemo(() => {
    if (!query.trim()) return events;
    const q = query.trim().toLowerCase();
    return events.filter(
      (ev) =>
        ev.action.toLowerCase().includes(q) ||
        ev.entity_type.toLowerCase().includes(q) ||
        (ev.actor_name?.toLowerCase().includes(q) ?? false)
    );
  }, [events, query]);

  return (
    <WorkspaceLayout
      activeNav="audit-logs"
      breadcrumb="Audit logs"
      breadcrumbGroup="Management"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Audit logs</h1>
        </div>
      </div>

      <section className="hc-upload-company" aria-label="Accounting company">
        <div>
          <div className="hc-upload-company__label">Accounting company</div>
          <div className="hc-upload-company__name">{company?.name ?? 'Workspace'}</div>
        </div>
        <span className="hc-appr-count hc-hide-mobile">
          Read-only workspace audit trail
        </span>
      </section>

      {error && (
        <div className="hc-upload-error-banner" role="alert">
          Unable to load audit logs: {error}
        </div>
      )}

      <div className="hc-docs-toolbar">
        <div className="hc-docs-search">
          <input
            type="search"
            className="hc-docs-search__input"
            style={{ paddingLeft: 12 }}
            placeholder="Search audit actions, entities, actors..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search audit events"
          />
        </div>
        <span className="hc-appr-count hc-hide-mobile">{filtered.length} events</span>
      </div>

      <div className="hc-ws-card">
        <div className="hc-table-wrap">
          <table className="hc-ws-table hc-docs-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Action</th>
                <th>Actor</th>
                <th>Entity</th>
                <th>Outcome</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="hc-docs-empty">
                    Loading audit events…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="hc-docs-empty">
                    No audit events recorded yet.
                  </td>
                </tr>
              ) : (
                filtered.map((ev) => (
                  <tr key={ev.id}>
                    <td className="hc-ws-table__time">{ev.created_at}</td>
                    <td className="hc-docs-id">{ev.action}</td>
                    <td className="hc-ws-table__vendor">{ev.actor_name ?? 'System'}</td>
                    <td className="hc-ws-table__vendor">
                      {ev.entity_type}
                      {ev.entity_id ? ` · ${ev.entity_id.slice(0, 8)}` : ''}
                    </td>
                    <td>
                      <span className="hc-ws-status">
                        <span
                          className={`hc-ws-dot hc-ws-dot--${
                            ev.outcome === 'success'
                              ? 'green'
                              : ev.outcome === 'attention'
                              ? 'amber'
                              : 'red'
                          }`}
                        />
                        <span>{ev.outcome}</span>
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="hc-dash-meta">
        <span>
          Audit records are append-only and exclude passwords and session tokens.
        </span>
      </div>
    </WorkspaceLayout>
  );
};
