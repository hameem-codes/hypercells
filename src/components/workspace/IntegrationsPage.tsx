import React, { useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';

interface IntegrationsPageProps {
  onNavigate: (path: string) => void;
}

export const IntegrationsPage: React.FC<IntegrationsPageProps> = ({
  onNavigate,
}) => {
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <WorkspaceLayout
      activeNav="integrations"
      breadcrumb="Integrations"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Integrations</h1>
          <p className="hc-dash-desc">
            Manage accounting destinations and programmatic access to
            Hypercells.
          </p>
        </div>
        <button
          type="button"
          className="hc-rev-outline-btn"
          onClick={() =>
            setNotice('Live status refresh requires a connected integrations API.')
          }
        >
          ↻ Refresh status
        </button>
      </div>

      {/* Company Row */}
      <section className="hc-upload-company" aria-label="Accounting company">
        <div>
          <div className="hc-upload-company__label">Accounting company</div>
          <div className="hc-upload-company__name">ABC Enterprises</div>
        </div>
        <span className="hc-appr-count">Current workspace</span>
      </section>

      {notice && (
        <div className="hc-upload-info-banner" role="status">
          {notice}
        </div>
      )}

      {/* Accounting Destinations */}
      <section className="hc-integ-group" aria-labelledby="integ-dest-title">
        <div className="hc-integ-group__head">
          <h2 id="integ-dest-title" className="hc-ws-card__title">
            Accounting destinations
          </h2>
          <p className="hc-integ-group__sub">
            Deliver approved financial documents to your accounting workflow.
          </p>
        </div>

        <div className="hc-ws-card hc-integ-list">
          <div className="hc-integ-row">
            <div className="hc-integ-row__icon" aria-hidden="true">T</div>
            <div className="hc-integ-row__body">
              <div className="hc-integ-row__title">Tally</div>
              <div className="hc-integ-row__desc">
                Post approved purchase invoices through XML / HTTP.
              </div>
              <div className="hc-integ-row__meta">ABC Enterprises</div>
            </div>
            <div className="hc-integ-row__status">
              <span className="hc-ws-status">
                <span className="hc-ws-dot hc-ws-dot--neutral" />
                <span>Unavailable (preview)</span>
              </span>
            </div>
            <button
              type="button"
              className="hc-rev-outline-btn"
              onClick={() =>
                setNotice('Tally configuration requires a connected backend.')
              }
            >
              Configure →
            </button>
          </div>

          <div className="hc-integ-row">
            <div className="hc-integ-row__icon" aria-hidden="true">CSV</div>
            <div className="hc-integ-row__body">
              <div className="hc-integ-row__title">CSV export</div>
              <div className="hc-integ-row__desc">
                Generate structured exports for invoices and expense receipts.
              </div>
              <div className="hc-integ-row__meta">
                UTF-8 · Standard export schema
              </div>
            </div>
            <div className="hc-integ-row__status">
              <span className="hc-ws-status">
                <span className="hc-ws-dot hc-ws-dot--green" />
                <span>Available</span>
              </span>
            </div>
            <button
              type="button"
              className="hc-rev-outline-btn"
              onClick={() =>
                setNotice('CSV schema configuration requires a connected backend.')
              }
            >
              Configure →
            </button>
          </div>
        </div>
      </section>

      {/* Developer Access */}
      <section className="hc-integ-group" aria-labelledby="integ-dev-title">
        <div className="hc-integ-group__head">
          <h2 id="integ-dev-title" className="hc-ws-card__title">
            Developer access
          </h2>
          <p className="hc-integ-group__sub">
            Connect external applications to the Hypercells service layer.
          </p>
        </div>

        <div className="hc-ws-card hc-integ-list">
          <div className="hc-integ-row">
            <div className="hc-integ-row__icon" aria-hidden="true">MCP</div>
            <div className="hc-integ-row__body">
              <div className="hc-integ-row__title">
                Model Context Protocol (MCP)
              </div>
              <div className="hc-integ-row__desc">
                Access document workflows through compatible MCP clients.
              </div>
              <div className="hc-integ-row__meta">
                Python MCP SDK · Local transport
              </div>
            </div>
            <div className="hc-integ-row__status">
              <span className="hc-ws-status">
                <span className="hc-ws-dot hc-ws-dot--neutral" />
                <span>Not configured</span>
              </span>
            </div>
            <button
              type="button"
              className="hc-ws-primary-btn"
              onClick={() =>
                setNotice('MCP setup requires a connected backend environment.')
              }
            >
              Set up MCP
            </button>
          </div>

          <div className="hc-integ-row">
            <div className="hc-integ-row__icon" aria-hidden="true">&lt;/&gt;</div>
            <div className="hc-integ-row__body">
              <div className="hc-integ-row__title">REST API</div>
              <div className="hc-integ-row__desc">
                Integrate external applications using authenticated API
                endpoints.
              </div>
              <div className="hc-integ-row__meta">FastAPI · Version 1</div>
            </div>
            <div className="hc-integ-row__status">
              <span className="hc-ws-status">
                <span className="hc-ws-dot hc-ws-dot--green" />
                <span>Available</span>
              </span>
            </div>
            <button
              type="button"
              className="hc-rev-outline-btn"
              onClick={() =>
                setNotice('API details require a connected backend environment.')
              }
            >
              View details →
            </button>
          </div>
        </div>
      </section>

      {/* Control Notice */}
      <div className="hc-appr-notice">
        <div className="hc-appr-notice__title">
          One workflow. Consistent financial controls.
        </div>
        <div className="hc-appr-notice__sub">
          All integrations respect document validation, authorization and
          company access restrictions.
        </div>
      </div>

      <div className="hc-dash-meta">
        <span>Integration configuration changes are recorded in the audit log.</span>
        <button
          type="button"
          className="hc-ws-action-link"
          onClick={() =>
            setNotice('Audit logs screen (Screen 10) is not yet implemented.')
          }
        >
          View audit logs ↗
        </button>
      </div>
    </WorkspaceLayout>
  );
};
