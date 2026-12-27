import React, { useEffect, useState } from 'react';
import { HypercellsLogo } from '../HypercellsLogo';

const STORAGE_KEY = 'hc-ws-sidebar-collapsed';

interface NavItem {
  id: string;
  label: string;
  count?: number;
  icon: React.ReactNode;
}

const iconProps = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

const WORKSPACE_NAV: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: (
      <svg {...iconProps}>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    id: 'upload',
    label: 'Upload documents',
    icon: (
      <svg {...iconProps}>
        <path d="M12 16V4" />
        <path d="m7 9 5-5 5 5" />
        <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
      </svg>
    ),
  },
  {
    id: 'documents',
    label: 'Documents',
    icon: (
      <svg {...iconProps}>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
        <path d="M8 13h8" />
        <path d="M8 17h5" />
      </svg>
    ),
  },
  {
    id: 'approvals',
    label: 'Approvals',
    count: 8,
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="m8.5 12.2 2.4 2.4 4.8-5" />
      </svg>
    ),
  },
  {
    id: 'deliveries',
    label: 'Deliveries',
    icon: (
      <svg {...iconProps}>
        <path d="M22 2 11 13" />
        <path d="m22 2-7 20-4-9-9-4 20-7z" />
      </svg>
    ),
  },
];

const MANAGEMENT_NAV: NavItem[] = [
  {
    id: 'mappings',
    label: 'Learned mappings',
    icon: (
      <svg {...iconProps}>
        <circle cx="6" cy="6" r="2.5" />
        <circle cx="18" cy="18" r="2.5" />
        <circle cx="18" cy="6" r="2.5" />
        <path d="M8.5 6H15.5" />
        <path d="M6 8.5v3a4 4 0 0 0 4 4h5.5" />
      </svg>
    ),
  },
  {
    id: 'integrations',
    label: 'Integrations',
    icon: (
      <svg {...iconProps}>
        <path d="M12 2 3 7l9 5 9-5-9-5z" />
        <path d="m3 17 9 5 9-5" />
        <path d="m3 12 9 5 9-5" />
      </svg>
    ),
  },
  {
    id: 'audit-logs',
    label: 'Audit logs',
    icon: (
      <svg {...iconProps}>
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5" />
        <path d="M12 7v5l3 2" />
      </svg>
    ),
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
];

interface WorkspaceLayoutProps {
  activeNav: string;
  breadcrumb: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export const WorkspaceLayout: React.FC<WorkspaceLayoutProps> = ({
  activeNav,
  breadcrumb,
  onNavigate,
  children,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(collapsed));
    } catch {
      // Ignore storage errors (e.g. private browsing restrictions)
    }
  }, [collapsed]);

  const handleToggleSidebar = () => {
    if (window.innerWidth <= 900) {
      setDrawerOpen((prev) => !prev);
    } else {
      setCollapsed((prev) => !prev);
    }
  };

  return (
    <div className={`hc-ws ${collapsed ? 'hc-ws--collapsed' : ''}`}>
      <aside
        className={`hc-ws-sidebar ${drawerOpen ? 'hc-ws-sidebar--open' : ''}`}
        aria-label="Workspace navigation"
      >
        <div className="hc-ws-sidebar__top">
          <a
            href="/"
            className="hc-ws-sidebar__brand"
            aria-label="hypercells. home"
            title="hypercells."
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
          >
            <HypercellsLogo variant="light" size={26} />
          </a>
          <button
            type="button"
            className="hc-ws-collapse-btn"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={handleToggleSidebar}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <line x1="9" y1="4" x2="9" y2="20" />
            </svg>
          </button>
        </div>

        <div className="hc-ws-selector" title="ABC Enterprises · Workspace">
          <span className="hc-ws-selector__avatar">A</span>
          <span className="hc-ws-selector__meta">
            <span className="hc-ws-selector__name">ABC Enterprises</span>
            <span className="hc-ws-selector__role">Workspace</span>
          </span>
        </div>

        <nav className="hc-ws-nav-group" aria-label="Workspace">
          <div className="hc-ws-nav-label">WORKSPACE</div>
          <ul className="hc-ws-nav-list">
            {WORKSPACE_NAV.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  title={collapsed ? item.label : undefined}
                  aria-label={item.label}
                  className={`hc-ws-nav-item ${
                    activeNav === item.id ? 'hc-ws-nav-item--active' : ''
                  }`}
                  onClick={() => {
                    setDrawerOpen(false);
                    if (item.id === 'dashboard') onNavigate('/workspace/dashboard');
                    if (item.id === 'upload') onNavigate('/workspace/upload');
                    if (item.id === 'documents') onNavigate('/workspace/documents');
                    if (item.id === 'approvals') onNavigate('/workspace/approvals');
                    if (item.id === 'deliveries') onNavigate('/workspace/deliveries');
                    if (item.id === 'mappings') onNavigate('/workspace/mappings');
                    if (item.id === 'integrations') onNavigate('/workspace/integrations');
                    if (item.id === 'audit-logs') onNavigate('/workspace/audit-logs');
                    if (item.id === 'settings') onNavigate('/workspace/settings');
                  }}
                >
                  <span className="hc-ws-nav-icon">{item.icon}</span>
                  <span className="hc-ws-nav-text">{item.label}</span>
                  {item.count !== undefined && (
                    <span className="hc-ws-nav-count">{item.count}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hc-ws-divider" />

        <nav className="hc-ws-nav-group" aria-label="Management">
          <div className="hc-ws-nav-label">MANAGEMENT</div>
          <ul className="hc-ws-nav-list">
            {MANAGEMENT_NAV.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  title={collapsed ? item.label : undefined}
                  aria-label={item.label}
                  className={`hc-ws-nav-item ${
                    activeNav === item.id ? 'hc-ws-nav-item--active' : ''
                  }`}
                  onClick={() => {
                    setDrawerOpen(false);
                    if (item.id === 'dashboard') onNavigate('/workspace/dashboard');
                    if (item.id === 'upload') onNavigate('/workspace/upload');
                    if (item.id === 'documents') onNavigate('/workspace/documents');
                    if (item.id === 'approvals') onNavigate('/workspace/approvals');
                    if (item.id === 'deliveries') onNavigate('/workspace/deliveries');
                    if (item.id === 'mappings') onNavigate('/workspace/mappings');
                    if (item.id === 'integrations') onNavigate('/workspace/integrations');
                    if (item.id === 'audit-logs') onNavigate('/workspace/audit-logs');
                    if (item.id === 'settings') onNavigate('/workspace/settings');
                  }}
                >
                  <span className="hc-ws-nav-icon">{item.icon}</span>
                  <span className="hc-ws-nav-text">{item.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hc-ws-account" title="Syed Mateen · Reviewer">
          <span className="hc-ws-account__avatar">SM</span>
          <span className="hc-ws-account__meta">
            <span className="hc-ws-account__name">Syed Mateen</span>
            <span className="hc-ws-account__role">Reviewer</span>
          </span>
        </div>
      </aside>

      <div className="hc-ws-main">
        <header className="hc-ws-topbar">
          <div className="hc-ws-topbar__left">
            <button
              type="button"
              className="hc-ws-menu-btn"
              aria-label="Toggle workspace navigation"
              onClick={handleToggleSidebar}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <line x1="9" y1="4" x2="9" y2="20" />
              </svg>
            </button>
            <div className="hc-ws-breadcrumb">
              <span className="hc-ws-breadcrumb__muted">Workspace</span>
              <span className="hc-ws-breadcrumb__sep">/</span>
              <span className="hc-ws-breadcrumb__current">{breadcrumb}</span>
            </div>
          </div>

          <div className="hc-ws-connection">
            <span className="hc-ws-dot hc-ws-dot--neutral" />
            <span>Tally status unavailable (preview)</span>
          </div>
        </header>

        <main className="hc-ws-content">{children}</main>
      </div>
    </div>
  );
};
