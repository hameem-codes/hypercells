import React, { useState } from 'react';
import { HypercellsLogo } from './HypercellsLogo';

const NAV_LINKS = [
  { label: 'Product', href: '#product' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Integrations', href: '#integrations' },
  { label: 'Developers', href: '#developers' },
];

export const Navbar: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="hc-nav-wrapper">
      <nav className="hc-nav" aria-label="Primary navigation">
        <a href="#top" className="hc-nav__brand" aria-label="hypercells. home">
          <HypercellsLogo variant="dark" size={24} />
        </a>

        <ul className="hc-nav__links">
          {NAV_LINKS.map((item) => (
            <li key={item.label}>
              <a href={item.href} className="hc-nav__link">
                {item.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="hc-nav__actions">
          <a href="/sign-in" className="hc-nav__signin">
            Sign in
          </a>
          <a href="/sign-in" className="hc-nav__cta">
            <span>Open workspace</span>
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3 8H13M13 8L9 4M13 8L9 12"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
        </div>

        <button
          type="button"
          className="hc-nav__toggle"
          aria-expanded={menuOpen}
          aria-controls="hc-mobile-menu"
          aria-label="Toggle navigation menu"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M6 6L18 18M6 18L18 6"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M4 7H20M4 12H20M4 17H20"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
          )}
        </button>
      </nav>

      {menuOpen && (
        <div id="hc-mobile-menu" className="hc-mobile-menu">
          <ul className="hc-mobile-menu__links">
            {NAV_LINKS.map((item) => (
              <li key={item.label}>
                <a
                  href={item.href}
                  className="hc-mobile-menu__link"
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="hc-mobile-menu__actions">
            <a
              href="/sign-in"
              className="hc-mobile-menu__signin"
              onClick={() => setMenuOpen(false)}
            >
              Sign in
            </a>
            <a
              href="/sign-in"
              className="hc-nav__cta hc-mobile-menu__cta"
              onClick={() => setMenuOpen(false)}
            >
              <span>Open workspace</span>
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3 8H13M13 8L9 4M13 8L9 12"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
