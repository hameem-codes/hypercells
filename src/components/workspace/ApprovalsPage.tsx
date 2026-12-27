import React, { useEffect, useMemo, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { ApprovalListItem } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';

interface ApprovalsPageProps {
  onNavigate: (path: string) => void;
}

export const ApprovalsPage: React.FC<ApprovalsPageProps> = ({ onNavigate }) => {
  const { handleUnauthorized } = useAuth();
  const [items, setItems] = useState<ApprovalListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'pending' | 'approved' | 'returned'>('pending');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiClient
      .getApprovals()
      .then((res) => {
        if (!active) return;
        setItems(res.items);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load approvals.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [handleUnauthorized]);

  const counts = useMemo(
    () => ({
      pending: items.filter((i) => i.approval_status === 'pending').length,
      approved: items.filter((i) => i.approval_status === 'approved').length,
      returned: items.filter((i) => i.approval_status === 'returned').length,
    }),
    [items]
  );

  const visible = useMemo(() => {
    return items.filter((r) => {
      if (r.approval_status !== tab) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return r.id.toLowerCase().includes(q) || r.document_id.toLowerCase().includes(q);
      }
      return true;
    });
  }, [items, tab, query]);

  return (
    <WorkspaceLayout
      activeNav="approvals"
      breadcrumb="Approvals"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Approvals</h1>
        </div>
      </div>

      <div className="hc-docs-tabs" role="tablist" aria-label="Approval status">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'pending'}
          className={`hc-docs-tab ${tab === 'pending' ? 'hc-docs-tab--active' : ''}`}
          onClick={() => setTab('pending')}
        >
          <span>Pending</span>
          <span className="hc-docs-tab__count">{counts.pending}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'approved'}
          className={`hc-docs-tab ${tab === 'approved' ? 'hc-docs-tab--active' : ''}`}
          onClick={() => setTab('approved')}
        >
          <span>Approved</span>
          <span className="hc-docs-tab__count">{counts.approved}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'returned'}
          className={`hc-docs-tab ${tab === 'returned' ? 'hc-docs-tab--active' : ''}`}
          onClick={() => setTab('returned')}
        >
          <span>Returned</span>
          <span className="hc-docs-tab__count">{counts.returned}</span>
        </button>
      </div>

      {error && (
        <div className="hc-upload-error-banner" role="alert">
          Unable to load approvals: {error}
        </div>
      )}

      <div className="hc-appr-grid hc-appr-grid--list">
        <section className="hc-ws-card hc-appr-list-panel" aria-label="Approval requests">
          <div className="hc-appr-list-head">
            <span className="hc-ws-card__title">
              {tab === 'pending'
                ? 'Pending approvals'
                : tab === 'approved'
                ? 'Approved requests'
                : 'Returned requests'}
            </span>
            <span className="hc-appr-count">{visible.length} requests</span>
          </div>

          <div className="hc-appr-search-wrap">
            <input
              type="search"
              className="hc-docs-search__input hc-appr-search"
              placeholder="Search approval requests..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search approval requests"
            />
          </div>

          <ul className="hc-appr-list">
            {loading ? (
              <li className="hc-appr-empty">Loading approvals…</li>
            ) : visible.length === 0 ? (
              <li className="hc-appr-empty">
                No {tab} approval requests in this workspace.
              </li>
            ) : (
              visible.map((req) => (
                <li key={req.id} className="hc-appr-item">
                  <div className="hc-appr-item__top">
                    <span className="hc-appr-item__id">{req.id}</span>
                    <span className="hc-appr-item__amt">{req.authorized_destination}</span>
                  </div>
                  <div className="hc-appr-item__meta">{req.requested_at}</div>
                </li>
              ))
            )}
          </ul>
        </section>

        <section className="hc-ws-card hc-appr-detail" aria-label="Selected approval details">
          <div className="hc-docs-empty">
            No approval request selected. Approval actions are deferred to Phase 1.6.
          </div>
        </section>
      </div>
    </WorkspaceLayout>
  );
};
