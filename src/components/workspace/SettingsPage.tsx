import React, { useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';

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
  const [section, setSection] = useState('General');
  const [workspaceName, setWorkspaceName] = useState('ABC Enterprises');
  const [timezone, setTimezone] = useState('Asia/Kolkata (UTC+05:30)');
  const [dateFormat, setDateFormat] = useState('DD MMM YYYY');
  const [notice, setNotice] = useState<string | null>(null);

  const isDirty =
    workspaceName !== 'ABC Enterprises' ||
    timezone !== 'Asia/Kolkata (UTC+05:30)' ||
    dateFormat !== 'DD MMM YYYY';

  const handleDiscard = () => {
    setWorkspaceName('ABC Enterprises');
    setTimezone('Asia/Kolkata (UTC+05:30)');
    setDateFormat('DD MMM YYYY');
    setNotice(null);
  };

  const handleSave = () => {
    if (!isDirty) return;
    setNotice(
      'Settings save API is not connected in this standalone frontend build.'
    );
  };

  return (
    <WorkspaceLayout
      activeNav="settings"
      breadcrumb="Settings"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Settings</h1>
          <p className="hc-dash-desc">
            Manage workspace preferences and application behaviour.
          </p>
        </div>
      </div>

      <div className="hc-set-grid">
        {/* Secondary Settings Navigation */}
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
                  onClick={() => {
                    setSection(item);
                    setNotice(null);
                  }}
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
                onClick={() =>
                  setNotice(
                    'Account management (Screen 12) is not yet implemented.'
                  )
                }
              >
                <span>Account management</span>
                <span aria-hidden="true">↗</span>
              </button>
            </li>
          </ul>
        </nav>

        {/* Settings Form Panel */}
        <div className="hc-set-main">
          {section === 'General' ? (
            <>
              <div>
                <h2 className="hc-set-heading">General</h2>
                <p className="hc-dash-desc">
                  Manage your workspace identity and regional preferences.
                </p>
              </div>

              {notice && (
                <div className="hc-upload-info-banner" role="status">
                  {notice}
                </div>
              )}

              {/* Workspace Information */}
              <section className="hc-ws-card hc-set-card">
                <div className="hc-set-card__head">
                  <h3 className="hc-ws-card__title">Workspace information</h3>
                  <p className="hc-set-card__sub">
                    Basic information used throughout Hypercells.
                  </p>
                </div>

                <div className="hc-set-row">
                  <div>
                    <div className="hc-set-row__label">Workspace name</div>
                    <div className="hc-set-row__sub">
                      Display name for this workspace.
                    </div>
                  </div>
                  <input
                    className="hc-rev-input hc-set-input"
                    value={workspaceName}
                    onChange={(e) => {
                      setWorkspaceName(e.target.value);
                      setNotice(null);
                    }}
                    aria-label="Workspace name"
                  />
                </div>

                <div className="hc-set-row">
                  <div>
                    <div className="hc-set-row__label">Accounting company</div>
                    <div className="hc-set-row__sub">
                      Company associated with this workspace.
                    </div>
                  </div>
                  <div className="hc-set-locked">
                    <span>ABC Enterprises</span>
                    <span aria-hidden="true">🔒</span>
                  </div>
                </div>

                <div className="hc-set-row">
                  <div className="hc-set-row__label">Workspace ID</div>
                  <div className="hc-set-id">WS-2026-001</div>
                </div>
              </section>

              {/* Regional Preferences */}
              <section className="hc-ws-card hc-set-card">
                <div className="hc-set-card__head">
                  <h3 className="hc-ws-card__title">Regional preferences</h3>
                  <p className="hc-set-card__sub">
                    Control how dates, times and financial values are displayed.
                  </p>
                </div>

                <div className="hc-set-row">
                  <div>
                    <div className="hc-set-row__label">Currency</div>
                    <div className="hc-set-row__sub">
                      Default accounting currency.
                    </div>
                  </div>
                  <div className="hc-set-locked">
                    <span>INR — Indian Rupee (₹)</span>
                    <span aria-hidden="true">🔒</span>
                  </div>
                </div>

                <div className="hc-set-row">
                  <div>
                    <div className="hc-set-row__label">Timezone</div>
                    <div className="hc-set-row__sub">
                      Used for displayed activity timestamps.
                    </div>
                  </div>
                  <select
                    className="hc-docs-select hc-set-input"
                    value={timezone}
                    onChange={(e) => {
                      setTimezone(e.target.value);
                      setNotice(null);
                    }}
                    aria-label="Timezone"
                  >
                    <option value="Asia/Kolkata (UTC+05:30)">
                      Asia/Kolkata (UTC+05:30)
                    </option>
                    <option value="UTC (UTC+00:00)">UTC (UTC+00:00)</option>
                  </select>
                </div>

                <div className="hc-set-row">
                  <div>
                    <div className="hc-set-row__label">Date format</div>
                    <div className="hc-set-row__sub">
                      Display format for document dates.
                    </div>
                  </div>
                  <select
                    className="hc-docs-select hc-set-input"
                    value={dateFormat}
                    onChange={(e) => {
                      setDateFormat(e.target.value);
                      setNotice(null);
                    }}
                    aria-label="Date format"
                  >
                    <option value="DD MMM YYYY">DD MMM YYYY</option>
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  </select>
                </div>
              </section>

              {/* Bottom Action Bar */}
              <div className="hc-set-footer">
                <span className="hc-ws-status hc-appr-count">
                  <span
                    className={`hc-ws-dot ${
                      isDirty ? 'hc-ws-dot--amber' : 'hc-ws-dot--neutral'
                    }`}
                  />
                  <span>
                    {isDirty ? 'Unsaved changes' : 'All changes saved'}
                  </span>
                </span>
                <div className="hc-rev-footer__actions">
                  <button
                    type="button"
                    className="hc-rev-outline-btn"
                    disabled={!isDirty}
                    onClick={handleDiscard}
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    className="hc-ws-primary-btn"
                    disabled={!isDirty}
                    onClick={handleSave}
                  >
                    Save changes
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="hc-ws-card hc-ws-card__pad">
              <h2 className="hc-set-heading">{section}</h2>
              <p className="hc-dash-desc" style={{ marginTop: 8 }}>
                Configuration options for {section.toLowerCase()} require a
                connected workspace settings backend.
              </p>
            </div>
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
};
