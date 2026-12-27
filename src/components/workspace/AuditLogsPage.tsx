import React, { useMemo, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { FilterSheet } from './FilterSheet';
import { DetailDrawer, MiniBarChart } from '../shared/InteractiveUI';

interface AuditLogsPageProps {
  onNavigate: (path: string) => void;
}

interface AuditEvent {
  time: string;
  date: string;
  event: string;
  detail: string;
  actor: string;
  initials: string;
  resource: string;
  source: 'Worker' | 'Web' | 'MCP';
  outcome: 'Success' | 'Attention' | 'Blocked';
  dot: 'green' | 'amber' | 'red';
  category: 'documents' | 'approvals' | 'deliveries' | 'mappings' | 'system';
}

const EVENTS: AuditEvent[] = [
  {
    time: '20:42:18',
    date: '21 Dec 2026',
    event: 'Purchase voucher posted',
    detail: 'Tally delivery completed',
    actor: 'System',
    initials: 'S',
    resource: 'INV-2026-002',
    source: 'Worker',
    outcome: 'Success',
    dot: 'green',
    category: 'deliveries',
  },
  {
    time: '20:38:52',
    date: '21 Dec 2026',
    event: 'Document approved',
    detail: 'Revision 2 · Tally',
    actor: 'Syed Mateen',
    initials: 'SM',
    resource: 'INV-2026-003',
    source: 'Web',
    outcome: 'Success',
    dot: 'green',
    category: 'approvals',
  },
  {
    time: '20:35:14',
    date: '21 Dec 2026',
    event: 'Document revision saved',
    detail: '2 extracted fields corrected',
    actor: 'Pragya Pandey',
    initials: 'PP',
    resource: 'INV-2026-003',
    source: 'Web',
    outcome: 'Success',
    dot: 'green',
    category: 'documents',
  },
  {
    time: '20:31:09',
    date: '21 Dec 2026',
    event: 'Delivery outcome uncertain',
    detail: 'Reconciliation required',
    actor: 'System',
    initials: 'S',
    resource: 'INV-2026-005',
    source: 'Worker',
    outcome: 'Attention',
    dot: 'amber',
    category: 'deliveries',
  },
  {
    time: '20:28:46',
    date: '21 Dec 2026',
    event: 'Vendor mapping confirmed',
    detail: 'Metro Supplies',
    actor: 'Pragya Pandey',
    initials: 'PP',
    resource: 'MAP-2026-018',
    source: 'Web',
    outcome: 'Success',
    dot: 'green',
    category: 'mappings',
  },
  {
    time: '20:24:11',
    date: '21 Dec 2026',
    event: 'Validation completed',
    detail: 'GST discrepancy detected',
    actor: 'System',
    initials: 'S',
    resource: 'INV-2026-001',
    source: 'Worker',
    outcome: 'Attention',
    dot: 'amber',
    category: 'documents',
  },
  {
    time: '20:19:32',
    date: '21 Dec 2026',
    event: 'CSV export generated',
    detail: 'Expense receipt',
    actor: 'Aparajita Singh',
    initials: 'AS',
    resource: 'REC-2026-004',
    source: 'Web',
    outcome: 'Success',
    dot: 'green',
    category: 'deliveries',
  },
  {
    time: '20:15:07',
    date: '21 Dec 2026',
    event: 'Delivery request blocked',
    detail: 'Authorization missing',
    actor: 'MCP client',
    initials: 'M',
    resource: 'INV-2026-008',
    source: 'MCP',
    outcome: 'Blocked',
    dot: 'red',
    category: 'system',
  },
];

const TABS = [
  { id: 'all', label: 'All activity' },
  { id: 'documents', label: 'Documents' },
  { id: 'approvals', label: 'Approvals' },
  { id: 'deliveries', label: 'Deliveries' },
  { id: 'mappings', label: 'Mappings' },
  { id: 'system', label: 'System' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export const AuditLogsPage: React.FC<AuditLogsPageProps> = ({ onNavigate }) => {
  const [tab, setTab] = useState<TabId>('all');
  const [query, setQuery] = useState('');
  const [actorFilter, setActorFilter] = useState('all');
  const [outcomeFilter, setOutcomeFilter] = useState('all');
  const [notice, setNotice] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<(typeof EVENTS)[number] | null>(null);

  const activeFilters =
    (actorFilter !== 'all' ? 1 : 0) + (outcomeFilter !== 'all' ? 1 : 0);

  const filtered = useMemo(() => {
    return EVENTS.filter((ev) => {
      if (tab !== 'all' && ev.category !== tab) return false;
      if (actorFilter !== 'all' && ev.actor !== actorFilter) return false;
      if (outcomeFilter !== 'all' && ev.outcome !== outcomeFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          ev.event.toLowerCase().includes(q) ||
          ev.resource.toLowerCase().includes(q) ||
          ev.actor.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tab, query, actorFilter, outcomeFilter]);

  const filterControls = (
    <>
      <select className="hc-docs-select" aria-label="Date range" defaultValue="7d">
        <option value="7d">Last 7 days</option>
        <option value="30d">Last 30 days</option>
      </select>
      <select
        className="hc-docs-select"
        value={actorFilter}
        onChange={(e) => setActorFilter(e.target.value)}
        aria-label="Actor"
      >
        <option value="all">All actors</option>
        <option value="System">System</option>
        <option value="Syed Mateen">Syed Mateen</option>
        <option value="Pragya Pandey">Pragya Pandey</option>
        <option value="Aparajita Singh">Aparajita Singh</option>
        <option value="MCP client">MCP client</option>
      </select>
      <select
        className="hc-docs-select"
        value={outcomeFilter}
        onChange={(e) => setOutcomeFilter(e.target.value)}
        aria-label="Outcome"
      >
        <option value="all">All outcomes</option>
        <option value="Success">Success</option>
        <option value="Attention">Attention</option>
        <option value="Blocked">Blocked</option>
      </select>
    </>
  );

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
          <p className="hc-dash-desc">
            Trace document activity, financial decisions and system changes.
          </p>
        </div>
        <button
          type="button"
          className="hc-rev-outline-btn"
          onClick={() =>
            setNotice('Audit export API is not connected in this preview.')
          }
        >
          ↓ Export logs
        </button>
      </div>

      {/* Company Row */}
      <section className="hc-upload-company" aria-label="Accounting company">
        <div>
          <div className="hc-upload-company__label">Accounting company</div>
          <div className="hc-upload-company__name">ABC Enterprises</div>
        </div>
        <span className="hc-appr-count hc-hide-mobile">
          All timestamps in IST (UTC+05:30)
        </span>
      </section>

      {notice && (
        <div className="hc-upload-info-banner" role="status">
          {notice}
        </div>
      )}

      {/* Daily Audit Event Activity (Illustrative Preview) */}
      <section className="hc-chart-card" aria-label="Audit activity chart">
        <div className="hc-chart-card__head">
          <h2 className="hc-chart-card__title">
            Event activity <span className="hc-chart-card__sub">(preview, last 7 days)</span>
          </h2>
        </div>
        <MiniBarChart
          height={132}
          ariaLabel="Illustrative daily audit event counts by outcome"
          series={[
            { key: 'success', label: 'Success', color: '#38634E' },
            { key: 'attention', label: 'Attention', color: '#C7A15B' },
            { key: 'blocked', label: 'Blocked', color: '#B45D5D' },
          ]}
          data={[
            { label: 'Dec 15', values: { success: 28, attention: 4, blocked: 1 } },
            { label: 'Dec 16', values: { success: 34, attention: 3, blocked: 0 } },
            { label: 'Dec 17', values: { success: 31, attention: 5, blocked: 1 } },
            { label: 'Dec 18', values: { success: 29, attention: 2, blocked: 0 } },
            { label: 'Dec 19', values: { success: 36, attention: 4, blocked: 1 } },
            { label: 'Dec 20', values: { success: 38, attention: 3, blocked: 0 } },
            { label: 'Dec 21', values: { success: 33, attention: 2, blocked: 1 } },
          ]}
        />
      </section>

      {/* Tabs */}
      <div className="hc-docs-tabs" role="tablist" aria-label="Audit categories">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`hc-docs-tab ${tab === t.id ? 'hc-docs-tab--active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="hc-docs-toolbar">
        <div className="hc-docs-search">
          <input
            type="search"
            className="hc-docs-search__input"
            style={{ paddingLeft: 12 }}
            placeholder="Search events, document IDs or users..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search audit events"
          />
        </div>
        <button
          type="button"
          className="hc-mobile-filter-btn"
          onClick={() => setFilterOpen(true)}
        >
          <span>Filters</span>
          {activeFilters > 0 && (
            <span className="hc-mobile-filter-badge">{activeFilters}</span>
          )}
        </button>
        <div className="hc-desktop-filters">{filterControls}</div>
        <span className="hc-appr-count hc-hide-mobile">248 events</span>
      </div>

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter audit events"
      >
        {filterControls}
      </FilterSheet>

      {/* Table + Mobile Timeline Records */}
      <div className="hc-ws-card">
        <div className="hc-table-wrap hc-desktop-table">
          <table className="hc-ws-table hc-docs-table">
            <thead>
              <tr>
                <th>Timestamp ↓</th>
                <th>Event</th>
                <th>Actor</th>
                <th>Resource</th>
                <th>Source</th>
                <th>Outcome</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="hc-docs-empty">
                    No audit events match your current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((ev) => (
                  <tr
                    key={`${ev.time}-${ev.resource}`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedEvent(ev)}
                  >
                    <td>
                      <div className="hc-docs-id">{ev.time}</div>
                      <div className="hc-docs-filename">{ev.date}</div>
                    </td>
                    <td>
                      <div className="hc-docs-id">{ev.event}</div>
                      <div className="hc-docs-filename">{ev.detail}</div>
                    </td>
                    <td>
                      <span className="hc-ws-status">
                        <span className="hc-audit-avatar" aria-hidden="true">
                          {ev.initials}
                        </span>
                        <span className="hc-ws-table__vendor">{ev.actor}</span>
                      </span>
                    </td>
                    <td className="hc-docs-id">{ev.resource}</td>
                    <td className="hc-ws-table__vendor">{ev.source}</td>
                    <td>
                      <span className="hc-ws-status">
                        <span className={`hc-ws-dot hc-ws-dot--${ev.dot}`} />
                        <span>{ev.outcome}</span>
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <ul className="hc-mobile-records" aria-label="Audit events list">
          {filtered.length === 0 ? (
            <li className="hc-docs-empty">No audit events match your current filters.</li>
          ) : (
            filtered.map((ev) => (
              <li key={`${ev.time}-${ev.resource}`} className="hc-mrec">
                <div className="hc-mrec__row">
                  <span className="hc-mrec__id">{ev.event}</span>
                  <span className="hc-ws-status hc-mrec__status">
                    <span className={`hc-ws-dot hc-ws-dot--${ev.dot}`} />
                    <span>{ev.outcome}</span>
                  </span>
                </div>
                <div className="hc-mrec__row hc-mrec__row--sub">
                  <span className="hc-mrec__muted">{ev.detail}</span>
                  <span className="hc-mrec__ref">{ev.resource}</span>
                </div>
                <div className="hc-mrec__row hc-mrec__row--foot">
                  <span className="hc-ws-status">
                    <span className="hc-audit-avatar" aria-hidden="true">
                      {ev.initials}
                    </span>
                    <span className="hc-mrec__file">{ev.actor} · {ev.source}</span>
                  </span>
                  <span className="hc-mrec__file">{ev.time}</span>
                </div>
              </li>
            ))
          )}
        </ul>
      </div>

      {/* Pagination */}
      <div className="hc-docs-pagination">
        <span className="hc-docs-pagination__info">
          Showing {filtered.length === 0 ? 0 : 1}–{filtered.length} of{' '}
          {tab === 'all' && !query && actorFilter === 'all' && outcomeFilter === 'all'
            ? 248
            : filtered.length}{' '}
          events
        </span>
        <div className="hc-docs-pagination__controls">
          <span className="hc-docs-rows-label">Rows per page: 8</span>
          <div className="hc-docs-pages">
            <button type="button" className="hc-docs-page-btn" disabled aria-label="Previous page">
              ‹
            </button>
            <button type="button" className="hc-docs-page-btn hc-docs-page-btn--active" aria-current="page">
              1
            </button>
            <button type="button" className="hc-docs-page-btn">2</button>
            <button type="button" className="hc-docs-page-btn">3</button>
            <button type="button" className="hc-docs-page-btn" aria-label="Next page">
              ›
            </button>
          </div>
        </div>
      </div>

      <div className="hc-dash-meta">
        <span>
          Audit records are read-only. Select an event to inspect its details.
        </span>
      </div>

      <DetailDrawer
        open={selectedEvent !== null}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.event ?? ''}
        subtitle={selectedEvent ? `Read-only audit event · ${selectedEvent.resource}` : undefined}
        footer={
          <button type="button" className="hc-rev-outline-btn" onClick={() => setSelectedEvent(null)}>
            Close
          </button>
        }
      >
        {selectedEvent && (
          <>
            <div className="hc-dkv-grid">
              <div className="hc-dkv">
                <div className="hc-dkv__k">Actor</div>
                <div className="hc-dkv__v">{selectedEvent.actor}</div>
              </div>
              <div className="hc-dkv">
                <div className="hc-dkv__k">Outcome</div>
                <div className="hc-dkv__v">{selectedEvent.outcome}</div>
              </div>
              <div className="hc-dkv">
                <div className="hc-dkv__k">Source</div>
                <div className="hc-dkv__v">{selectedEvent.source}</div>
              </div>
              <div className="hc-dkv">
                <div className="hc-dkv__k">Resource</div>
                <div className="hc-dkv__v">{selectedEvent.resource}</div>
              </div>
            </div>
            <div style={{ fontSize: 12.5, color: '#626b65', lineHeight: 1.5 }}>
              Recorded at {selectedEvent.time} on {selectedEvent.date}. Audit records are immutable and read-only; sensitive credentials and tokens are excluded.
            </div>
          </>
        )}
      </DetailDrawer>
    </WorkspaceLayout>
  );
};
