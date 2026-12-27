import React, { useMemo, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';

interface AccountPageProps {
  onNavigate: (path: string) => void;
}

const MEMBERS = [
  {
    name: 'Syed Mateen',
    you: true,
    email: 'mateen@example.com',
    initials: 'SM',
    role: 'Administrator',
    status: 'Active',
    lastActive: 'Current session',
  },
  {
    name: 'Aparajita Singh',
    you: false,
    email: 'aparajita@example.com',
    initials: 'AS',
    role: 'Approver',
    status: 'Active',
    lastActive: '15 minutes ago',
  },
  {
    name: 'Pragya Pandey',
    you: false,
    email: 'pragya@example.com',
    initials: 'PP',
    role: 'Reviewer',
    status: 'Active',
    lastActive: '1 hour ago',
  },
];

const PERSONAL_NAV = ['My profile', 'Security', 'Active sessions'];
const ACCESS_NAV = ['Team members', 'Roles & permissions', 'Invitations'];

export const AccountPage: React.FC<AccountPageProps> = ({ onNavigate }) => {
  const [section, setSection] = useState('Team members');
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [notice, setNotice] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return MEMBERS.filter((m) => {
      if (roleFilter !== 'all' && m.role !== roleFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          m.name.toLowerCase().includes(q) ||
          m.email.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [query, roleFilter]);

  return (
    <WorkspaceLayout
      activeNav="settings"
      breadcrumb="Team members"
      breadcrumbGroup="Account"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Account management</h1>
          <p className="hc-dash-desc">
            Manage your account, workspace members and access permissions.
          </p>
        </div>
      </div>

      <div className="hc-set-grid">
        {/* Secondary Navigation (Horizontal Chip Strip on Mobile/Tablet) */}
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
          <div className="hc-set-nav__label">WORKSPACE ACCESS</div>
          <ul className="hc-set-nav__list">
            {ACCESS_NAV.map((item) => (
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
          <button
            type="button"
            className="hc-set-nav__item hc-set-nav__item--ext"
            onClick={() => onNavigate('/workspace/settings')}
          >
            <span>Workspace settings</span>
            <span aria-hidden="true">›</span>
          </button>
        </nav>

        {/* Main Panel */}
        <div className="hc-set-main">
          {section === 'Team members' ? (
            <>
              <div className="hc-dash-header">
                <div>
                  <h2 className="hc-set-heading">Team members</h2>
                  <p className="hc-dash-desc">
                    Manage who has access to ABC Enterprises.
                  </p>
                </div>
                <button
                  type="button"
                  className="hc-ws-primary-btn"
                  onClick={() =>
                    setNotice(
                      'Member invitation API is not connected in this preview.'
                    )
                  }
                >
                  <span aria-hidden="true">+</span>
                  <span>Invite member</span>
                </button>
              </div>

              <section className="hc-upload-company" aria-label="Current workspace">
                <div>
                  <div className="hc-upload-company__label">
                    Current workspace
                  </div>
                  <div className="hc-upload-company__name">ABC Enterprises</div>
                </div>
                <span className="hc-appr-count">
                  3 active members · 1 pending invitation
                </span>
              </section>

              {notice && (
                <div className="hc-upload-info-banner" role="status">
                  {notice}
                </div>
              )}

              <div className="hc-docs-toolbar">
                <div className="hc-docs-search">
                  <input
                    type="search"
                    className="hc-docs-search__input"
                    style={{ paddingLeft: 12 }}
                    placeholder="Search members by name or email..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label="Search members"
                  />
                </div>
                <select
                  className="hc-docs-select"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  aria-label="Role"
                >
                  <option value="all">All roles</option>
                  <option value="Administrator">Administrator</option>
                  <option value="Approver">Approver</option>
                  <option value="Reviewer">Reviewer</option>
                </select>
                <select className="hc-docs-select hc-desktop-only-ctrl" aria-label="Status" defaultValue="all">
                  <option value="all">All statuses</option>
                  <option value="Active">Active</option>
                </select>
                <span className="hc-appr-count hc-hide-mobile">{filtered.length} members</span>
              </div>

              <div className="hc-ws-card">
                <div className="hc-table-wrap hc-desktop-table">
                  <table className="hc-ws-table hc-docs-table">
                    <thead>
                      <tr>
                        <th>Member</th>
                        <th>Role</th>
                        <th>Status</th>
                        <th>Last active</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((m) => (
                        <tr key={m.email}>
                          <td>
                            <span className="hc-ws-status" style={{ gap: 10 }}>
                              <span
                                className="hc-audit-avatar"
                                style={{ width: 28, height: 28, fontSize: 10.5 }}
                                aria-hidden="true"
                              >
                                {m.initials}
                              </span>
                              <span>
                                <div className="hc-docs-id">
                                  {m.name}{' '}
                                  {m.you && (
                                    <span className="hc-appr-count">(You)</span>
                                  )}
                                </div>
                                <div className="hc-docs-filename">{m.email}</div>
                              </span>
                            </span>
                          </td>
                          <td className="hc-ws-table__vendor">{m.role}</td>
                          <td>
                            <span className="hc-ws-status">
                              <span className="hc-ws-dot hc-ws-dot--green" />
                              <span>{m.status}</span>
                            </span>
                          </td>
                          <td className="hc-ws-table__time">{m.lastActive}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="hc-docs-menu-trigger"
                              aria-label={`Actions for ${m.name}`}
                              onClick={() =>
                                setNotice(
                                  `Role changes for ${m.name} require a connected RBAC API.`
                                )
                              }
                            >
                              ⋯
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Purpose-built mobile member records */}
                <ul className="hc-mobile-records" aria-label="Team members list">
                  {filtered.map((m) => (
                    <li key={m.email} className="hc-mrec">
                      <div className="hc-mrec__row">
                        <span className="hc-ws-status" style={{ gap: 10 }}>
                          <span
                            className="hc-audit-avatar"
                            style={{ width: 32, height: 32, fontSize: 11 }}
                            aria-hidden="true"
                          >
                            {m.initials}
                          </span>
                          <span>
                            <div className="hc-mrec__id">
                              {m.name}{' '}
                              {m.you && <span className="hc-appr-count">(You)</span>}
                            </div>
                            <div className="hc-mrec__file">{m.email}</div>
                          </span>
                        </span>
                        <button
                          type="button"
                          className="hc-docs-menu-trigger"
                          aria-label={`Actions for ${m.name}`}
                          onClick={() =>
                            setNotice(
                              `Role changes for ${m.name} require a connected RBAC API.`
                            )
                          }
                        >
                          ⋯
                        </button>
                      </div>
                      <div className="hc-mrec__row hc-mrec__row--foot">
                        <span className="hc-ws-status hc-mrec__status">
                          <span className="hc-ws-dot hc-ws-dot--green" />
                          <span>{m.role} · {m.status}</span>
                        </span>
                        <span className="hc-mrec__file">{m.lastActive}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="hc-ws-card__title">Pending invitations</h3>
                <p className="hc-dash-desc" style={{ marginTop: 2 }}>
                  People invited to join this workspace.
                </p>
              </div>

              <div className="hc-ws-card hc-integ-row">
                <div className="hc-integ-row__icon" aria-hidden="true">✉</div>
                <div className="hc-integ-row__body">
                  <div className="hc-integ-row__title">accounts@example.com</div>
                  <div className="hc-integ-row__meta">
                    Invited 21 Dec 2026 · Reviewer
                  </div>
                </div>
                <div className="hc-integ-row__status">
                  <span className="hc-ws-status">
                    <span className="hc-ws-dot hc-ws-dot--amber" />
                    <span>Pending</span>
                  </span>
                </div>
                <button
                  type="button"
                  className="hc-rev-outline-btn hc-integ-row__btn"
                  onClick={() =>
                    setNotice(
                      'Resend invite requires a connected invitations API.'
                    )
                  }
                >
                  Resend invite
                </button>
              </div>

              <div className="hc-dash-meta">
                <span>
                  Workspace access and permission changes are recorded in Audit
                  logs.
                </span>
              </div>
            </>
          ) : (
            <div className="hc-ws-card hc-ws-card__pad">
              <h2 className="hc-set-heading">{section}</h2>
              <p className="hc-dash-desc" style={{ marginTop: 8 }}>
                {section} requires a connected account management backend.
              </p>
            </div>
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
};
