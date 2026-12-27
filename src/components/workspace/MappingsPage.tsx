import React, { useCallback, useEffect, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { ConfirmDialog } from '../shared/InteractiveUI';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { MappingListItem } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';
import { validateLedgerInput } from '../../lib/mappings/helpers';

interface MappingsPageProps {
  onNavigate: (path: string) => void;
}

export const MappingsPage: React.FC<MappingsPageProps> = ({ onNavigate }) => {
  const { company, handleUnauthorized, refreshSummary } = useAuth();
  const [items, setItems] = useState<MappingListItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({ vendor: 0, stock_item: 0 });
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<'vendor' | 'stock_item'>('vendor');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [query, setQuery] = useState('');

  const [editing, setEditing] = useState<MappingListItem | null>(null);
  const [editLedger, setEditLedger] = useState('');
  const [deactivating, setDeactivating] = useState<MappingListItem | null>(null);
  const [busy, setBusy] = useState(false);

  const loadMappings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getMappings({
        mapping_type: tab,
        search: query,
        is_active:
          statusFilter === 'all' ? undefined : statusFilter === 'active',
        page: 1,
        page_size: 50,
      });
      setItems(res.items);
      setTotal(res.total);
      setCounts(res.counts);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to load mappings.');
    } finally {
      setLoading(false);
    }
  }, [tab, query, statusFilter, handleUnauthorized]);

  useEffect(() => {
    void loadMappings();
  }, [loadMappings]);

  const handleSaveEdit = async () => {
    if (!editing) return;
    const validationErr = validateLedgerInput(editLedger);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiClient.updateMapping(editing.id, {
        expected_version: editing.version,
        target_ledger: editLedger.trim(),
      });
      setEditing(null);
      setNotice('Mapping updated. Historical approvals and exports remain unchanged.');
      await Promise.all([loadMappings(), refreshSummary()]);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to update mapping.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivating) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiClient.deactivateMapping(deactivating.id, deactivating.version);
      setDeactivating(null);
      setNotice('Mapping deactivated. It will no longer be suggested for future documents.');
      await Promise.all([loadMappings(), refreshSummary()]);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to deactivate mapping.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <WorkspaceLayout
      activeNav="mappings"
      breadcrumb="Learned mappings"
      breadcrumbGroup="Management"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Learned mappings</h1>
        </div>
      </div>

      <section className="hc-upload-company" aria-label="Accounting company">
        <div>
          <div className="hc-upload-company__label">Accounting company</div>
          <div className="hc-upload-company__name">{company?.name ?? 'Workspace'}</div>
        </div>
        <span className="hc-appr-count hc-hide-mobile">
          Human-confirmed mappings specific to this company
        </span>
      </section>

      {error && (
        <div className="hc-upload-error-banner" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="hc-rev-warning" role="status">
          <div>
            <div className="hc-rev-warning__title">{notice}</div>
          </div>
        </div>
      )}

      <div className="hc-docs-tabs" role="tablist" aria-label="Mapping types">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'vendor'}
          className={`hc-docs-tab ${tab === 'vendor' ? 'hc-docs-tab--active' : ''}`}
          onClick={() => setTab('vendor')}
        >
          <span>Vendor mappings</span>
          <span className="hc-docs-tab__count">{counts.vendor ?? 0}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'stock_item'}
          className={`hc-docs-tab ${tab === 'stock_item' ? 'hc-docs-tab--active' : ''}`}
          onClick={() => setTab('stock_item')}
        >
          <span>Stock item mappings</span>
          <span className="hc-docs-tab__count">{counts.stock_item ?? 0}</span>
        </button>
      </div>

      <div className="hc-docs-toolbar">
        <div className="hc-docs-search">
          <input
            type="search"
            className="hc-docs-search__input"
            style={{ paddingLeft: 12 }}
            placeholder="Search supplier, identifier, or ledger..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search mappings"
          />
        </div>
        <select
          className="hc-docs-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
          aria-label="Mapping status"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <div className="hc-ws-card">
        <div className="hc-table-wrap">
          <table className="hc-ws-table hc-docs-table">
            <thead>
              <tr>
                <th>Extracted supplier</th>
                <th>Identifier</th>
                <th>Target ledger</th>
                <th>Source</th>
                <th style={{ textAlign: 'right' }}>Times used</th>
                <th>Last used</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="hc-docs-empty">
                    Loading mappings…
                  </td>
                </tr>
              ) : tab === 'stock_item' ? (
                <tr>
                  <td colSpan={8} className="hc-docs-empty">
                    Stock-item mappings are deferred. Only human-confirmed vendor mappings are active in Phase 1.8.
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="hc-docs-empty">
                    No vendor mappings confirmed yet. Confirm a supplier ledger inside Review Studio.
                  </td>
                </tr>
              ) : (
                items.map((m) => (
                  <tr key={m.id}>
                    <td className="hc-docs-id">{m.extracted_source_name}</td>
                    <td className="hc-ws-table__vendor">{m.supplier_gstin ?? m.normalized_source_identity}</td>
                    <td className="hc-ws-table__vendor">{m.target_name}</td>
                    <td className="hc-ws-table__vendor">{m.confirmation_source}</td>
                    <td style={{ textAlign: 'right' }}>{m.usage_count}</td>
                    <td className="hc-ws-table__time">
                      {m.last_used_at ? new Date(m.last_used_at).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td>
                      <span className="hc-ws-status">
                        <span
                          className={`hc-ws-dot hc-ws-dot--${m.is_active ? 'positive' : 'neutral'}`}
                        />
                        <span>{m.is_active ? 'Active' : 'Inactive'}</span>
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="hc-rev-outline-btn"
                          onClick={() => {
                            setEditing(m);
                            setEditLedger(m.target_name);
                            setError(null);
                          }}
                        >
                          Edit
                        </button>
                        {m.is_active && (
                          <button
                            type="button"
                            className="hc-rev-outline-btn"
                            onClick={() => setDeactivating(m)}
                          >
                            Deactivate
                          </button>
                        )}
                      </div>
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
          Showing {items.length === 0 ? 0 : 1}–{items.length} of {total} mappings
        </span>
      </div>

      <div className="hc-dash-meta">
        <span>
          Confirmed mappings are local deterministic suggestions — not connected to Tally or AI models.
        </span>
      </div>

      <ConfirmDialog
        open={Boolean(editing)}
        title={`Edit mapping for ${editing?.extracted_source_name ?? ''}`}
        description="Updates apply to future suggestions only and do not alter historical revisions or exports."
        confirmLabel={busy ? 'Saving…' : 'Save ledger'}
        onCancel={() => setEditing(null)}
        onConfirm={() => void handleSaveEdit()}
      >
        <label className="hc-rev-field">
          <span>Target accounting ledger</span>
          <input
            className="hc-rev-input"
            value={editLedger}
            onChange={(e) => setEditLedger(e.target.value)}
            placeholder="e.g. Safety Supplies Purchases"
          />
        </label>
      </ConfirmDialog>

      <ConfirmDialog
        open={Boolean(deactivating)}
        title={`Deactivate ${deactivating?.extracted_source_name ?? ''}?`}
        description="Inactive mappings stop appearing as suggestions while preserving historical usage records."
        confirmLabel={busy ? 'Deactivating…' : 'Deactivate'}
        tone="danger"
        onCancel={() => setDeactivating(null)}
        onConfirm={() => void handleDeactivate()}
      />
    </WorkspaceLayout>
  );
};
