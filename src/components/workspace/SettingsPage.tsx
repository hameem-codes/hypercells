import React, { useEffect, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { WorkspaceSettingsResponse } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';
import {
  ALLOWED_DATE_FORMATS,
  ALLOWED_TIMEZONES,
  validateWorkspaceName,
} from '../../lib/workspace/helpers';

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
  const { company, handleUnauthorized, refreshSummary, checkSession } = useAuth() as ReturnType<
    typeof useAuth
  > & { checkSession?: () => Promise<void> };
  const [section, setSection] = useState('General');
  const [settings, setSettings] = useState<WorkspaceSettingsResponse | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [timezoneInput, setTimezoneInput] = useState('Asia/Kolkata');
  const [dateFormatInput, setDateFormatInput] = useState('DD/MM/YYYY');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    apiClient
      .getWorkspaceSettings(controller.signal)
      .then((res) => {
        setSettings(res);
        setNameInput(res.company_name);
        setTimezoneInput(res.timezone);
        setDateFormatInput(res.date_format);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiClientError && err.status === 401) {
          handleUnauthorized();
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load workspace settings.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [handleUnauthorized]);

  const isDirty = Boolean(
    settings &&
      (nameInput.trim() !== settings.company_name ||
        timezoneInput !== settings.timezone ||
        dateFormatInput !== settings.date_format)
  );

  const handleSave = async () => {
    if (!settings || !isDirty || saving) return;
    const nameErr = validateWorkspaceName(nameInput);
    if (nameErr) {
      setError(nameErr);
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await apiClient.updateWorkspaceSettings({
        company_name: nameInput.trim(),
        timezone: timezoneInput,
        date_format: dateFormatInput,
        currency: 'INR',
      });
      setSettings(updated);
      setNameInput(updated.company_name);
      setTimezoneInput(updated.timezone);
      setDateFormatInput(updated.date_format);
      setNotice('Workspace preferences saved.');
      await Promise.all([refreshSummary(), checkSession?.()]);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (!settings) return;
    setNameInput(settings.company_name);
    setTimezoneInput(settings.timezone);
    setDateFormatInput(settings.date_format);
    setError(null);
    setNotice(null);
  };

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

              <section className="hc-ws-card hc-set-card">
                <div className="hc-set-card__head">
                  <h3 className="hc-ws-card__title">Workspace information</h3>
                </div>

                <div className="hc-set-row">
                  <label htmlFor="ws-company-name" className="hc-set-row__label">
                    Accounting company
                  </label>
                  <input
                    id="ws-company-name"
                    className="hc-rev-input"
                    value={nameInput}
                    disabled={loading || saving}
                    onChange={(e) => setNameInput(e.target.value)}
                  />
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
                    Changes do not modify historical revisions, approved totals, or exported artifacts.
                    Dashboard activity buckets remain grouped in UTC.
                  </p>
                </div>

                <div className="hc-set-row">
                  <div className="hc-set-row__label">Currency</div>
                  <div className="hc-set-locked">
                    <span>{settings?.currency ?? 'INR'} (fixed for Phase 1)</span>
                  </div>
                </div>

                <div className="hc-set-row">
                  <label htmlFor="ws-timezone" className="hc-set-row__label">
                    Timezone
                  </label>
                  <select
                    id="ws-timezone"
                    className="hc-docs-select"
                    value={timezoneInput}
                    disabled={loading || saving}
                    onChange={(e) => setTimezoneInput(e.target.value)}
                  >
                    {ALLOWED_TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="hc-set-row">
                  <label htmlFor="ws-date-format" className="hc-set-row__label">
                    Date format
                  </label>
                  <select
                    id="ws-date-format"
                    className="hc-docs-select"
                    value={dateFormatInput}
                    disabled={loading || saving}
                    onChange={(e) => setDateFormatInput(e.target.value)}
                  >
                    {ALLOWED_DATE_FORMATS.map((df) => (
                      <option key={df} value={df}>
                        {df}
                      </option>
                    ))}
                  </select>
                </div>
              </section>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="hc-rev-outline-btn"
                  disabled={!isDirty || saving}
                  onClick={handleReset}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="hc-ws-primary-btn"
                  disabled={!isDirty || saving}
                  onClick={() => void handleSave()}
                >
                  {saving ? 'Saving…' : 'Save preferences'}
                </button>
              </div>
            </>
          ) : (
            <div className="hc-ws-card hc-ws-card__pad">
              <h2 className="hc-set-heading">{section}</h2>
              <p className="hc-dash-desc" style={{ marginTop: 8 }}>
                Advanced configuration for {section.toLowerCase()} is unavailable in the local prototype.
              </p>
            </div>
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
};
