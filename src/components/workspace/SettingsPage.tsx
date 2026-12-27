import React, { useEffect, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { WorkspaceSettingsResponse } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';

interface SettingsPageProps {
  onNavigate: (path: string) => void;
}

const SETTINGS_NAV = [
  'General',
  'Document processing',
  'Validation rules',
  'Approval workflow',
  'Notifications',
  'Data & storage',
  'System information',
];

export const SettingsPage: React.FC<SettingsPageProps> = ({ onNavigate }) => {
  const { company, handleUnauthorized } = useAuth();
  const [section, setSection] = useState('General');
  const [settings, setSettings] = useState<WorkspaceSettingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiClient
      .getWorkspaceSettings()
      .then((res) => {
        if (!active) return;
        setSettings(res);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load workspace settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [handleUnauthorized]);

  return (
    <WorkspaceLayout
      activeNav="settings"
      breadcrumb="Settings"
      breadcrumbGroup="Management"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Settings</h1>
        </div>
      </div>

      <div className="hc-set-grid">
        <nav className="hc-set-nav" aria-label="Settings sections">
          <div className="hc-set-nav__label">WORKSPACE SETTINGS</div>
          <ul className="hc-set-nav__list">
            {SETTINGS_NAV.map((item) => (
              <li key={item}>
                <button
                  type="button"
                  className={`hc-set-nav__item ${
                    section === item ? 'hc-set-nav__item--active' : ''
                  }`}
                  onClick={() => setSection(item)}
                >
                  {item}
                </button>
              </li>
            ))}
          </ul>

          <div className="hc-set-nav__div" />
          <div className="hc-set-nav__label">RELATED</div>
          <ul className="hc-set-nav__list">
            <li>
              <button
                type="button"
                className="hc-set-nav__item hc-set-nav__item--ext"
                onClick={() => onNavigate('/workspace/integrations')}
              >
                <span>Integrations</span>
                <span aria-hidden="true">↗</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                className="hc-set-nav__item hc-set-nav__item--ext"
                onClick={() => onNavigate('/workspace/account')}
              >
                <span>Account management</span>
                <span aria-hidden="true">↗</span>
              </button>
            </li>
          </ul>
        </nav>

        <div className="hc-set-main">
          {section === 'General' ? (
            <>
              <div>
                <h2 className="hc-set-heading">General</h2>
              </div>

              {loading && (
                <div className="hc-upload-info-banner" role="status">
                  Loading workspace settings…
                </div>
              )}

              {error && (
                <div className="hc-upload-error-banner" role="alert">
                  Unable to load workspace settings: {error}
                </div>
              )}

              <section className="hc-ws-card hc-set-card">
                <div className="hc-set-card__head">
                  <h3 className="hc-ws-card__title">Workspace information</h3>
                </div>

                <div className="hc-set-row">
                  <div className="hc-set-row__label">Accounting company</div>
                  <div className="hc-set-locked">
                    <span>{settings?.company_name ?? company?.name ?? '—'}</span>
                  </div>
                </div>

                <div className="hc-set-row">
                  <div className="hc-set-row__label">Company ID</div>
                  <div className="hc-set-id">{settings?.company_id ?? company?.id ?? '—'}</div>
                </div>
              </section>

              <section className="hc-ws-card hc-set-card">
                <div className="hc-set-card__head">
                  <h3 className="hc-ws-card__title">Regional preferences</h3>
                  <p className="hc-set-card__sub">
                    Initialized workspace defaults (read-only in Phase 1.2).
                  </p>
                </div>

                <div className="hc-set-row">
                  <div className="hc-set-row__label">Currency</div>
                  <div className="hc-set-locked">
                    <span>{settings?.currency ?? '—'}</span>
                  </div>
                </div>

                <div className="hc-set-row">
                  <div className="hc-set-row__label">Timezone</div>
                  <div className="hc-set-locked">
                    <span>{settings?.timezone ?? '—'}</span>
                  </div>
                </div>

                <div className="hc-set-row">
                  <div className="hc-set-row__label">Date format</div>
                  <div className="hc-set-locked">
                    <span>{settings?.date_format ?? '—'}</span>
                  </div>
                </div>
              </section>

              <div className="hc-upload-info-banner" role="status">
                Editing and saving workspace settings is deferred to Phase 1.10.
              </div>
            </>
          ) : (
            <div className="hc-ws-card hc-ws-card__pad">
              <h2 className="hc-set-heading">{section}</h2>
              <p className="hc-dash-desc" style={{ marginTop: 8 }}>
                Configuration options for {section.toLowerCase()} are deferred to Phase 1.10.
              </p>
            </div>
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
};
