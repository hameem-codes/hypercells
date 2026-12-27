import React, { useCallback, useEffect, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { DetailDrawer } from '../shared/InteractiveUI';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { AuditEventListItem } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';
import {
  auditOutcomeDot,
  formatAuditAction,
  formatAuditOutcome,
} from '../../lib/audit/helpers';

interface AuditLogsPageProps {
  onNavigate: (path: string) => void;
}

type OutcomeTab = 'all' | 'success' | 'attention' | 'failed';

export const AuditLogsPage: React.FC<AuditLogsPageProps> = ({ onNavigate }) => {
  const { company, handleUnauthorized } = useAuth();
  const [events, setEvents] = useState<AuditEventListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [outcomeCounts, setOutcomeCounts] = useState<Record<string, number>>({ all: 0 });
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const [outcomeTab, setOutcomeTab] = useState<OutcomeTab>('all');
  const [entityFilter, setEntityFilter] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AuditEventListItem | null>(null);

  const loadEvents = useCallback(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    apiClient
      .getAuditEvents(
        {
          search: query,
          outcome: outcomeTab === 'all' ? undefined : outcomeTab,
          entity_type: entityFilter || undefined,
          page,
          page_size: pageSize,
        },
        controller.signal
      )
      .then((res) => {
        setEvents(res.items);
        setTotal(res.total);
        setOutcomeCounts(res.outcome_counts);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiClientError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load audit events.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, outcomeTab, entityFilter, page, handleUnauthorized]);

  useEffect(() => loadEvents(), [loadEvents]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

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
          Append-only workspace audit trail
        </span>
      </section>

      {error && (
        <div className="hc-upload-error-banner" role="alert">
          Unable to load audit logs: {error}
        </div>
      )}

      <div className="hc-docs-tabs" role="tablist" aria-label="Audit outcome">
        {(
          [
            { id: 'all', label: 'All events', count: outcomeCounts.all ?? 0 },
            { id: 'success', label: 'Success', count: outcomeCounts.success ?? 0 },
            { id: 'attention', label: 'Attention', count: outcomeCounts.attention ?? 0 },
            { id: 'failed', label: 'Failed', count: outcomeCounts.failed ?? 0 },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={outcomeTab === t.id}
            className={`hc-docs-tab ${outcomeTab === t.id ? 'hc-docs-tab--active' : ''}`}
            onClick={() => {
              setOutcomeTab(t.id);
              setPage(1);
            }}
          >
            <span>{t.label}</span>
            <span className="hc-docs-tab__count">{t.count}</span>
          </button>
        ))}
      </div>

      <div className="hc-docs-toolbar">
        <div className="hc-docs-search">
          <input
            type="search"
            className="hc-docs-search__input"
            style={{ paddingLeft: 12 }}
            placeholder="Search audit actions, entities, actors..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            aria-label="Search audit events"
          />
        </div>
        <select
          className="hc-docs-select"
          value={entityFilter}
          onChange={(e) => {
            setEntityFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Entity type"
        >
          <option value="">All entities</option>
          <option value="document">Document</option>
          <option value="approval">Approval</option>
          <option value="delivery">Delivery</option>
          <option value="export_batch">Export batch</option>
          <option value="export_artifact">Export artifact</option>
          <option value="learned_mapping">Learned mapping</option>
          <option value="user_session">Session</option>
        </select>
        <span className="hc-appr-count hc-hide-mobile">{total} events</span>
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
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={5} className="hc-docs-empty">
                    No matching audit events found.
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr
                    key={ev.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelected(ev)}
                  >
                    <td className="hc-ws-table__time">
                      {new Date(ev.created_at).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <div className="hc-docs-id">{formatAuditAction(ev.action)}</div>
                      <div className="hc-docs-filename">{ev.action}</div>
                    </td>
                    <td className="hc-ws-table__vendor">{ev.actor_name ?? 'System'}</td>
                    <td className="hc-ws-table__vendor">
                      {ev.entity_type}
                      {ev.entity_id ? ` · ${ev.entity_id.slice(0, 8)}` : ''}
                    </td>
                    <td>
                      <span className="hc-ws-status">
                        <span
                          className={`hc-ws-dot hc-ws-dot--${auditOutcomeDot(ev.outcome)}`}
                        />
                        <span>{formatAuditOutcome(ev.outcome)}</span>
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="hc-docs-pagination">
        <span className="hc-docs-pagination__info">
          Showing {events.length === 0 ? 0 : (page - 1) * pageSize + 1}–
          {(page - 1) * pageSize + events.length} of {total} events
        </span>
        {totalPages > 1 && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="hc-rev-outline-btn"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <button
              type="button"
              className="hc-rev-outline-btn"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </button>
          </div>
        )}
      </div>

      <div className="hc-dash-meta">
        <span>
          Audit records are application-level append-only and exclude credentials and session tokens.
        </span>
      </div>

      <DetailDrawer
        open={Boolean(selected)}
        title={selected ? formatAuditAction(selected.action) : 'Audit event'}
        subtitle={selected ? `${selected.action} · ${selected.id}` : undefined}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div>
              <div className="hc-appr-label">Timestamp (UTC)</div>
              <div className="hc-appr-auth-val">{selected.created_at}</div>
            </div>
            <div>
              <div className="hc-appr-label">Actor</div>
              <div className="hc-appr-auth-val">{selected.actor_name ?? 'System'}</div>
            </div>
            <div>
              <div className="hc-appr-label">Entity</div>
              <div className="hc-appr-auth-val">
                {selected.entity_type}
                {selected.entity_id ? ` · ${selected.entity_id}` : ''}
              </div>
            </div>
            <div>
              <div className="hc-appr-label">Outcome</div>
              <div className="hc-appr-auth-val">{formatAuditOutcome(selected.outcome)}</div>
            </div>
            <div>
              <div className="hc-appr-label">Metadata</div>
              <pre
                style={{
                  fontSize: 11.5,
                  background: '#F4F7F5',
                  padding: 10,
                  borderRadius: 6,
                  overflowX: 'auto',
                  margin: 0,
                }}
              >
                {JSON.stringify(selected.event_metadata ?? {}, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </DetailDrawer>
    </WorkspaceLayout>
  );
};
