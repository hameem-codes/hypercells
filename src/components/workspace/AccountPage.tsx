import React, { useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { useAuth } from '../../lib/auth/AuthContext';
import { formatRoleLabel, getInitials } from '../../lib/auth/helpers';

interface AccountPageProps {
  onNavigate: (path: string) => void;
}

const PERSONAL_NAV = ['My profile', 'Security', 'Active sessions'];
const ACCESS_NAV = ['Team members', 'Roles & permissions', 'Invitations'];

export const AccountPage: React.FC<AccountPageProps> = ({ onNavigate }) => {
  const { user, company } = useAuth();
  const [section, setSection] = useState('Team members');

  const roleLabel = user ? formatRoleLabel(user.role) : '—';
  const userName = user?.name ?? '—';
  const userEmail = user?.email ?? '—';
  const companyName = company?.name ?? '—';

  return (
    <WorkspaceLayout
      activeNav="settings"
      breadcrumb="Account management"
      breadcrumbGroup="Account"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Account management</h1>
        </div>
      </div>

      <div className="hc-set-grid">
        <nav className="hc-set-nav" aria-label="Account sections">
          <div className="hc-set-nav__label">PERSONAL</div>
          <ul className="hc-set-nav__list">
            {PERSONAL_NAV.map((item) => (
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
          <div className="hc-set-nav__label">WORKSPACE ACCESS</div>
          <ul className="hc-set-nav__list">
            {ACCESS_NAV.map((item) => (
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
          <button
            type="button"
            className="hc-set-nav__item hc-set-nav__item--ext"
            onClick={() => onNavigate('/workspace/settings')}
          >
            <span>Workspace settings</span>
            <span aria-hidden="true">›</span>
          </button>
        </nav>

        <div className="hc-set-main">
          {section === 'Team members' ? (
            <>
              <div className="hc-dash-header">
                <div>
                  <h2 className="hc-set-heading">Team members</h2>
                </div>
              </div>

              <section className="hc-upload-company" aria-label="Current workspace">
                <div>
                  <div className="hc-upload-company__label">Current workspace</div>
                  <div className="hc-upload-company__name">{companyName}</div>
                </div>
                <span className="hc-appr-count">1 active member · 0 pending invitations</span>
              </section>

              <div className="hc-ws-card">
                <div className="hc-table-wrap">
                  <table className="hc-ws-table hc-docs-table">
                    <thead>
                      <tr>
                        <th>Member</th>
                        <th>Role</th>
                        <th>Status</th>
                        <th>Session</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          <span className="hc-ws-status" style={{ gap: 10 }}>
                            <span
                              className="hc-audit-avatar"
                              style={{ width: 28, height: 28, fontSize: 10.5 }}
                              aria-hidden="true"
                            >
                              {getInitials(userName)}
                            </span>
                            <span>
                              <div className="hc-docs-id">
                                {userName} <span className="hc-appr-count">(You)</span>
                              </div>
                              <div className="hc-docs-filename">{userEmail}</div>
                            </span>
                          </span>
                        </td>
                        <td className="hc-ws-table__vendor">{roleLabel}</td>
                        <td>
                          <span className="hc-ws-status">
                            <span className="hc-ws-dot hc-ws-dot--green" />
                            <span>Active</span>
                          </span>
                        </td>
                        <td className="hc-ws-table__time">Current session</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="hc-upload-info-banner" role="status">
                Team invitations and role management are unavailable in the local prototype.
              </div>
            </>
          ) : section === 'My profile' ? (
            <section className="hc-ws-card hc-set-card">
              <div className="hc-set-card__head">
                <h2 className="hc-ws-card__title">My profile</h2>
              </div>
              <div className="hc-set-row">
                <div className="hc-set-row__label">Name</div>
                <div className="hc-set-locked">{userName}</div>
              </div>
              <div className="hc-set-row">
                <div className="hc-set-row__label">Email</div>
                <div className="hc-set-locked">{userEmail}</div>
              </div>
              <div className="hc-set-row">
                <div className="hc-set-row__label">Role</div>
                <div className="hc-set-locked">{roleLabel}</div>
              </div>
              <div className="hc-set-row">
                <div className="hc-set-row__label">Company</div>
                <div className="hc-set-locked">{companyName}</div>
              </div>
            </section>
          ) : (
            <div className="hc-ws-card hc-ws-card__pad">
              <h2 className="hc-set-heading">{section}</h2>
              <p className="hc-dash-desc" style={{ marginTop: 8 }}>
                {section} management is unavailable in the local prototype.
              </p>
            </div>
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
};
