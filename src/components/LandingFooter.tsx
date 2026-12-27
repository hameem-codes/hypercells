import React from 'react';
import { HypercellsLogo } from './HypercellsLogo';

const PRODUCT_LINKS = [
  { label: 'Capabilities', href: '#product' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Integrations', href: '#integrations-overview' },
  { label: 'Financial controls', href: '#developers' },
];

const RESOURCE_LINKS = [
  'Documentation',
  'API reference',
  'MCP setup',
  'Help & support',
];

const COMPANY_LINKS = [
  'About',
  'Contact',
  'Privacy policy',
  'Terms of service',
];

export const LandingFooter: React.FC = () => {
  return (
    <footer className="hc-footer" aria-label="Site footer">
      {/* Organic curved hillside upper boundary */}
      <svg
        className="hc-footer__curve"
        viewBox="0 0 1440 48"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 16 C130 4 235 22 370 10 C500 0 600 36 760 35 C910 34 1030 13 1160 20 C1270 26 1350 37 1440 17 L1440 48 L0 48 Z"
          fill="#172923"
        />
      </svg>

      <div className="hc-footer__body">
        <div className="hc-footer__inner">
          <div className="hc-footer__grid">
            {/* Brand Column */}
            <div className="hc-footer__brand">
              <a
                href="#top"
                className="hc-footer__logo-link"
                aria-label="hypercells. back to top"
              >
                <HypercellsLogo variant="light" size={44} />
              </a>
              <p className="hc-footer__tagline">
                Financial data. Under control.
              </p>
              <p className="hc-footer__desc">
                Human-controlled accounting
                <br />
                automation.
              </p>
            </div>

            {/* Product Column */}
            <nav className="hc-footer__col" aria-label="Product">
              <h2 className="hc-footer__col-title">Product</h2>
              <ul className="hc-footer__list">
                {PRODUCT_LINKS.map((link) => (
                  <li key={link.label}>
                    <a href={link.href} className="hc-footer__link">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            {/* Resources Column */}
            <nav className="hc-footer__col" aria-label="Resources">
              <h2 className="hc-footer__col-title">Resources</h2>
              <ul className="hc-footer__list">
                {RESOURCE_LINKS.map((label) => (
                  <li key={label}>
                    <span
                      className="hc-footer__link hc-footer__link--unavailable"
                      aria-disabled="true"
                      title="Destination page is not yet available in this standalone landing build"
                    >
                      {label}
                    </span>
                  </li>
                ))}
              </ul>
            </nav>

            {/* Company Column */}
            <nav className="hc-footer__col" aria-label="Company">
              <h2 className="hc-footer__col-title">Company</h2>
              <ul className="hc-footer__list">
                {COMPANY_LINKS.map((label) => (
                  <li key={label}>
                    <span
                      className="hc-footer__link hc-footer__link--unavailable"
                      aria-disabled="true"
                      title="Destination page is not yet available in this standalone landing build"
                    >
                      {label}
                    </span>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="hc-footer__divider" role="separator" />

          <div className="hc-footer__bottom">
            <span className="hc-footer__copyright">
              © 2026 Hypercells. All rights reserved.
            </span>
            <a
              href="#top"
              className="hc-footer__top-link"
              aria-label="Back to top"
            >
              <span>Back to top</span>
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M8 13V3M8 3L3.5 7.5M8 3L12.5 7.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </a>
          </div>
        </div>
      </div>

      {/* Bottom layered mountain and tree silhouettes */}
      <svg
        className="hc-footer__mountains"
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0,78 C160,52 320,88 520,68 C720,48 880,82 1080,62 C1240,46 1350,64 1440,56 L1440,120 L0,120 Z"
          fill="#20382F"
          opacity="0.72"
        />
        <path
          d="M0,92 C210,72 410,104 660,78 C910,52 1120,96 1440,74 L1440,120 L0,120 Z"
          fill="#2B443A"
          opacity="0.58"
        />
        <path
          d="M0,106 C190,94 380,114 620,98 C860,82 1120,108 1440,94 L1440,120 L0,120 Z"
          fill="#12241E"
        />
      </svg>
    </footer>
  );
};
