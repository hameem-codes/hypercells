import React, { useEffect, useState } from 'react';
import { HypercellsLogo } from '../HypercellsLogo';
import { useAuth } from '../../lib/auth/AuthContext';
import { formatRoleLabel, getInitials } from '../../lib/auth/helpers';

const STORAGE_KEY = 'hc-ws-sidebar-collapsed';

interface NavItem {
  id: string;
  label: string;
  path: string;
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
    path: '/workspace/dashboard',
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
    path: '/workspace/upload',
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
    path: '/workspace/documents',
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
    path: '/workspace/approvals',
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
    path: '/workspace/deliveries',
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
    path: '/workspace/mappings',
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
    path: '/workspace/integrations',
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
    path: '/workspace/audit-logs',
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
    path: '/workspace/settings',
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
];

const DEV_NAV: NavItem[] = [
  {
    id: 'evaluation',
    label: 'Evaluation lab',
    path: '/workspace/evaluation',
    icon: (
      <svg {...iconProps}>
        <path d="M9 3h6" />
        <path d="M10 3v6.5L4.8 19a1.5 1.5 0 0 0 1.3 2.2h11.8a1.5 1.5 0 0 0 1.3-2.2L14 9.5V3" />
        <path d="M7.5 15h9" />
      </svg>
    ),
  },
];

interface WorkspaceLayoutProps {
  activeNav: string;
  breadcrumb: string;
  breadcrumbGroup?: string;
  flush?: boolean;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export const WorkspaceLayout: React.FC<WorkspaceLayoutProps> = ({
  activeNav,
  breadcrumb,
  breadcrumbGroup = 'Workspace',
  flush = false,
  onNavigate,
  children,
}) => {
  const { user, company, summary, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const companyName = company?.name ?? 'Workspace';
  const companyInitial = companyName.charAt(0).toUpperCase() || 'W';
  const userName = user?.name ?? 'Account';
  const userRole = user ? formatRoleLabel(user.role) : '';
  const userInitials = getInitials(userName);
  const pendingApprovals = summary?.pending_approvals ?? 0;

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logout();
      setDrawerOpen(false);
      onNavigate('/sign-in');
    } finally {
      setSigningOut(false);
    }
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(collapsed));
    } catch {
      // Ignore storage errors
    }
  }, [collapsed]);

  // Lock body scroll and listen for Escape when mobile drawer is open
  useEffect(() => {
    if (!drawerOpen) {
      document.body.style.overflow = '';
      return;
    }
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const handleToggleSidebar = () => {
    if (window.innerWidth <= 900) {
      setDrawerOpen((prev) => !prev);
    } else {
      setCollapsed((prev) => !prev);
    }
  };

  const renderGroup = (label: string, items: NavItem[]) => (
    <nav className="hc-ws-nav-group" aria-label={label}>
      <div className="hc-ws-nav-label">{label.toUpperCase()}</div>
      <ul className="hc-ws-nav-list">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              title={collapsed ? item.label : undefined}
              aria-label={item.label}
              aria-current={activeNav === item.id ? 'page' : undefined}
              className={`hc-ws-nav-item ${
                activeNav === item.id ? 'hc-ws-nav-item--active' : ''
              }`}
              onClick={() => {
                setDrawerOpen(false);
                onNavigate(item.path);
              }}
            >
              <span className="hc-ws-nav-icon">{item.icon}</span>
              <span className="hc-ws-nav-text">{item.label}</span>
              {item.id === 'approvals' && pendingApprovals > 0 && (
                <span className="hc-ws-nav-count">{pendingApprovals}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );

  return (
    <div className={`hc-ws ${collapsed ? 'hc-ws--collapsed' : ''}`}>
      {drawerOpen && (
        <div
          className="hc-ws-backdrop"
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
        />
      )}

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
              setDrawerOpen(false);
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

          <button
            type="button"
            className="hc-ws-drawer-close"
            aria-label="Close navigation menu"
            onClick={() => setDrawerOpen(false)}
          >
            ×
          </button>
        </div>

        {renderGroup('Workspace', WORKSPACE_NAV)}
        <div className="hc-ws-divider" />
        {renderGroup('Management', MANAGEMENT_NAV)}
        <div className="hc-ws-divider" />
        {renderGroup('Development', DEV_NAV)}

        <div className="hc-ws-selector" title={`${companyName} · Workspace`}>
          <span className="hc-ws-selector__avatar">{companyInitial}</span>
          <span className="hc-ws-selector__meta">
            <span className="hc-ws-selector__name">{companyName}</span>
            <span className="hc-ws-selector__role">Workspace</span>
          </span>
        </div>

        <button
          type="button"
          className="hc-ws-account"
          title={`${userName} · Account management`}
          onClick={() => {
            setDrawerOpen(false);
            onNavigate('/workspace/account');
          }}
        >
          <span className="hc-ws-account__avatar">{userInitials}</span>
          <span className="hc-ws-account__meta">
            <span className="hc-ws-account__name">{userName}</span>
            <span className="hc-ws-account__role">{userRole}</span>
          </span>
        </button>
      </aside>

      <div className="hc-ws-main">
        <header className="hc-ws-topbar">
          <div className="hc-ws-topbar__left">
            <button
              type="button"
              className="hc-ws-menu-btn"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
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
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="18" x2="20" y2="18" />
              </svg>
            </button>
            <div className="hc-ws-breadcrumb">
              {breadcrumbGroup && breadcrumbGroup !== 'Workspace' && (
                <>
                  <span className="hc-ws-breadcrumb__muted">{breadcrumbGroup}</span>
                  <span className="hc-ws-breadcrumb__sep">/</span>
                </>
              )}
              <span className="hc-ws-breadcrumb__current">{breadcrumb}</span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              className="hc-ws-connection"
              title="Local prototype · Simulated extraction mode"
            >
              <span className="hc-ws-dot hc-ws-dot--neutral" />
              <span className="hc-ws-connection__text">
                Local prototype (simulated mode)
              </span>
            </div>
            <button
              type="button"
              className="hc-ws-action-link"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
            >
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </header>

        <main
          key={activeNav}
          className={`hc-ws-content ${flush ? 'hc-ws-content--flush' : ''}`}
        >
          {children}
        </main>
      </div>
    </div>
  );
};
