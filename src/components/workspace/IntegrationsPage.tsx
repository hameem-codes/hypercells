import React from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { useAuth } from '../../lib/auth/AuthContext';

interface IntegrationsPageProps {
  onNavigate: (path: string) => void;
}

export const IntegrationsPage: React.FC<IntegrationsPageProps> = ({
  onNavigate,
}) => {
  const { company } = useAuth();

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
          <div className="hc-upload-company__name">{company?.name ?? 'Workspace'}</div>
        </div>
        <span className="hc-appr-count">Current workspace</span>
      </section>

      <section className="hc-integ-group" aria-labelledby="integ-dest-title">
        <div className="hc-integ-group__head">
          <h2 id="integ-dest-title" className="hc-ws-card__title">
            Accounting destinations &amp; extraction
          </h2>
        </div>

        <div className="hc-ws-card hc-integ-list">
          <div className="hc-integ-row">
            <div className="hc-integ-row__icon" aria-hidden="true">T</div>
            <div className="hc-integ-row__body">
              <div className="hc-integ-row__title">Tally</div>
              <div className="hc-integ-row__desc">
                Deferred to Phase 2 production integration.
              </div>
              <div className="hc-integ-row__meta">{company?.name ?? 'Workspace'}</div>
            </div>
            <div className="hc-integ-row__status">
              <span className="hc-ws-status">
                <span className="hc-ws-dot hc-ws-dot--neutral" />
                <span>Not connected</span>
              </span>
            </div>
          </div>

          <div className="hc-integ-row">
            <div className="hc-integ-row__icon" aria-hidden="true">CSV</div>
            <div className="hc-integ-row__body">
              <div className="hc-integ-row__title">CSV export</div>
              <div className="hc-integ-row__desc">
                Structured invoice and receipt exports (planned for Phase 1.7).
              </div>
              <div className="hc-integ-row__meta">UTF-8 · Export schema pending</div>
            </div>
            <div className="hc-integ-row__status">
              <span className="hc-ws-status">
                <span className="hc-ws-dot hc-ws-dot--amber" />
                <span>Not yet available</span>
              </span>
            </div>
          </div>

          <div className="hc-integ-row">
            <div className="hc-integ-row__icon" aria-hidden="true">EX</div>
            <div className="hc-integ-row__body">
              <div className="hc-integ-row__title">Extraction mode</div>
              <div className="hc-integ-row__desc">
                Simulated extraction is planned for Phase 1.3 and is not operational yet.
              </div>
              <div className="hc-integ-row__meta">Simulated mode (planned)</div>
            </div>
            <div className="hc-integ-row__status">
              <span className="hc-ws-status">
                <span className="hc-ws-dot hc-ws-dot--neutral" />
                <span>Not operational</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="hc-integ-group" aria-labelledby="integ-dev-title">
        <div className="hc-integ-group__head">
          <h2 id="integ-dev-title" className="hc-ws-card__title">
            Developer access
          </h2>
        </div>

        <div className="hc-ws-card hc-integ-list">
          <div className="hc-integ-row">
            <div className="hc-integ-row__icon" aria-hidden="true">MCP</div>
            <div className="hc-integ-row__body">
              <div className="hc-integ-row__title">
                Model Context Protocol (MCP)
              </div>
              <div className="hc-integ-row__desc">
                Deferred to Phase 2 production integration.
              </div>
              <div className="hc-integ-row__meta">Unavailable in local prototype</div>
            </div>
            <div className="hc-integ-row__status">
              <span className="hc-ws-status">
                <span className="hc-ws-dot hc-ws-dot--neutral" />
                <span>Unavailable</span>
              </span>
            </div>
          </div>

          <div className="hc-integ-row">
            <div className="hc-integ-row__icon" aria-hidden="true">&lt;/&gt;</div>
            <div className="hc-integ-row__body">
              <div className="hc-integ-row__title">REST API</div>
              <div className="hc-integ-row__desc">
                Locally available for implemented health, auth, and read-only Phase 1.2 endpoints.
              </div>
              <div className="hc-integ-row__meta">FastAPI · /api/v1</div>
            </div>
            <div className="hc-integ-row__status">
              <span className="hc-ws-status">
                <span className="hc-ws-dot hc-ws-dot--green" />
                <span>Locally available</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="hc-dash-meta">
        <span>Integration configuration changes will be recorded in the audit log.</span>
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
