import React from 'react';
import { HypercellsLogo } from '../HypercellsLogo';

const WORKFLOWS = [
  {
    label: 'EXTRACT',
    icon: (
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path d="M8 4.5H16.5L21 9V22.5C21 23.3 20.3 24 19.5 24H8C7.2 24 6.5 23.3 6.5 22.5V6C6.5 5.2 7.2 4.5 8 4.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M16 4.5V9.5H21" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M10.5 14.5H17.5M10.5 18.5H15.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    label: 'VALIDATE',
    icon: (
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path d="M6.5 14.5L11.5 19.5L21.5 8.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    label: 'APPROVE',
    icon: (
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path d="M14 4L22 7.3V13.8C22 19 18.5 22.6 14 24.3C9.5 22.6 6 19 6 13.8V7.3L14 4Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M10.3 14.2L12.8 16.7L17.8 11.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    label: 'DELIVER',
    icon: (
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <rect x="6" y="5.5" width="16" height="17" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M10 11H18M10 15H18M10 19H14.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
];

interface AuthLayoutProps {
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({
  onNavigate,
  children,
}) => {
  return (
    <div className="hc-auth">
      {/* Left Branding Panel */}
      <aside className="hc-auth__brand" aria-label="Hypercells branding">
        <a
          href="/"
          className="hc-auth__brand-logo"
          aria-label="hypercells. home"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
        >
          <HypercellsLogo variant="light" size={28} />
        </a>

        <div className="hc-auth__brand-center">
          <h1 className="hc-auth__headline">
            Financial data.
            <br />
            Under control.
          </h1>
          <p className="hc-auth__sub">Extract. Validate. Approve. Post.</p>

          <div className="hc-auth__workflows" aria-label="Workflow stages">
            {WORKFLOWS.map((item) => (
              <div key={item.label} className="hc-auth__wf-item">
                <div className="hc-auth__wf-box">{item.icon}</div>
                <span className="hc-auth__wf-label">{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="hc-auth__brand-footer">
          Human-controlled accounting automation.
        </div>
      </aside>

      {/* Right Authentication Panel */}
      <main className="hc-auth__main">
        <div className="hc-auth__form-wrap">
          <a
            href="/"
            className="hc-auth__mobile-logo"
            aria-label="hypercells. home"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
          >
            <HypercellsLogo variant="dark" size={24} />
          </a>

          {children}

          <div className="hc-auth__footer">
            <span>Privacy policy</span>
            <span className="hc-auth__footer-sep">·</span>
            <span>Help</span>
          </div>
        </div>
      </main>
    </div>
  );
};
