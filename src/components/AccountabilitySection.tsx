import React from 'react';
import { HypercellsLogo } from './HypercellsLogo';

const EVAL_SIDEBAR_ITEMS = [
  {
    label: 'Dashboard',
    icon: (
      <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M3 9.5L10 3.5L17 9.5V16.5C17 17.05 16.55 17.5 16 17.5H4C3.45 17.5 3 17.05 3 16.5V9.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M7.5 17.5V12H12.5V17.5" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    label: 'Documents',
    icon: (
      <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M5.5 2.5H11.5L15.5 6.5V16.5C15.5 17.05 15.05 17.5 14.5 17.5H5.5C4.95 17.5 4.5 17.05 4.5 16.5V3.5C4.5 2.95 4.95 2.5 5.5 2.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M11 2.5V7H15.5" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    label: 'Approvals',
    icon: (
      <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="3.5" y="3.5" width="13" height="13" rx="2" stroke="currentColor" strokeWidth="1.4" />
        <path d="M6.8 10.2L9 12.4L13.5 7.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    label: 'Deliveries',
    icon: (
      <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M2.5 6.5H11.5V14.5H2.5V6.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M11.5 9H15L17.5 11.8V14.5H11.5V9Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="6" cy="14.8" r="1.5" fill="#192F28" stroke="currentColor" strokeWidth="1.3" />
        <circle cx="14.2" cy="14.8" r="1.5" fill="#192F28" stroke="currentColor" strokeWidth="1.3" />
      </svg>
    ),
  },
  {
    label: 'Integrations',
    icon: (
      <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M8.5 11.5L11.5 8.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M6.5 13.5L5.2 14.8C4 16 2.5 14.5 3.7 13.3L6 11C7.2 9.8 8.7 11.3 7.5 12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M13.5 6.5L14.8 5.2C16 4 17.5 5.5 16.3 6.7L14 9C12.8 10.2 11.3 8.7 12.5 7.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    label: 'Audit logs',
    icon: (
      <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="4" y="3" width="12" height="14" rx="1.8" stroke="currentColor" strokeWidth="1.4" />
        <path d="M7 7H13M7 10.5H13M7 14H10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    label: 'Settings',
    icon: (
      <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <circle cx="10" cy="10" r="2.6" stroke="currentColor" strokeWidth="1.4" />
        <path d="M10 3.2V5M10 15V16.8M3.2 10H5M15 10H16.8M5.2 5.2L6.5 6.5M13.5 13.5L14.8 14.8M14.8 5.2L13.5 6.5M6.5 13.5L5.2 14.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    label: 'Evaluation lab',
    icon: (
      <svg width="14" height="14" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M7.5 3.5H12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M8.5 3.5V8L4.5 15.2C4.1 16 4.6 17 5.5 17H14.5C15.4 17 15.9 16 15.5 15.2L11.5 8V3.5" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M6.5 13H13.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    ),
  },
];

const METRIC_CARDS = [
  'Field accuracy',
  'Document accuracy',
  'Validation recall',
  'Processing time',
];

const ACCURACY_BARS = [
  { label: 'Invoice number', width: '88%' },
  { label: 'Invoice date', width: '82%' },
  { label: 'Supplier GSTIN', width: '64%' },
  { label: 'Taxable amount', width: '79%' },
  { label: 'GST amounts', width: '69%' },
  { label: 'Grand total', width: '85%' },
];

const FAILURE_ITEMS = [
  'OCR / text recognition',
  'Line item extraction',
  'GSTIN extraction',
  'Date normalization',
];

const TRUST_FEATURES = [
  {
    title: 'Controlled access',
    description:
      'Workspace-specific roles and permissions govern access to financial documents.',
    icon: (
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect x="8.5" y="15.5" width="19" height="14" rx="3" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12.5 15.5V11.5C12.5 8.5 15 6 18 6C21 6 23.5 8.5 23.5 11.5V15.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M18 20.5V24.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'Accountable processing',
    description:
      'Document revisions, approvals and accounting deliveries are recorded through traceable audit events.',
    icon: (
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path d="M11 16C11 12.1 14.1 9 18 9C21.9 9 25 12.1 25 16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M14.2 16.5C14.2 14.4 15.9 12.7 18 12.7C20.1 12.7 21.8 14.4 21.8 16.5C21.8 21.2 19.6 25.4 16.5 28" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M18 16.5C18 20.2 16.6 23.6 13.8 26.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M24.8 20.2C24.4 23.1 23 25.8 21 27.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M8.5 20C8.5 18.7 8.7 17.5 9 16.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'Measured reliability',
    description:
      'Repeatable benchmarks evaluate extraction accuracy, validation recall and processing performance.',
    icon: (
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect x="7" y="21" width="5" height="9" rx="1" stroke="currentColor" strokeWidth="1.5" />
        <rect x="15.5" y="15" width="5" height="15" rx="1" stroke="currentColor" strokeWidth="1.5" />
        <rect x="24" y="8" width="5" height="22" rx="1" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    title: 'Isolated evaluation',
    description:
      'Engineering tests and benchmark runs remain separate from live accounting deliveries.',
    icon: (
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path d="M14 7H22" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M15.2 7V14.2L8.5 26.2C7.8 27.5 8.7 29 10.2 29H25.8C27.3 29 28.2 27.5 27.5 26.2L20.8 14.2V7" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M11.6 22.5H24.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    ),
  },
];

export const AccountabilitySection: React.FC = () => {
  return (
    <section
      id="accountability"
      className="hc-trust"
      aria-labelledby="hc-trust-heading"
    >
      <div className="hc-trust__backdrop" aria-hidden="true" />

      <div className="hc-trust__inner">
        <header className="hc-trust__header">
          <h2 id="hc-trust-heading" className="hc-trust__heading">
            <span className="hc-trust__heading-line">
              Built for financial data.
            </span>
            <span className="hc-trust__heading-line hc-trust__heading-accent">
              Engineered for accountability.
            </span>
          </h2>
          <p className="hc-trust__desc">
            Transparent workflows, controlled access and measurable reliability.
          </p>
        </header>

        <div className="hc-trust__grid">
          {/* Left Column: Evaluation Lab Preview */}
          <div
            className="hc-eval-preview"
            role="region"
            aria-label="Evaluation Lab illustrative preview"
          >
            <aside className="hc-eval-sidebar" aria-hidden="true">
              <div className="hc-eval-sidebar__brand">
                <HypercellsLogo variant="light" size={18} />
              </div>
              <ul className="hc-eval-sidebar__nav">
                {EVAL_SIDEBAR_ITEMS.map(({ label, icon }) => (
                  <li
                    key={label}
                    className={`hc-eval-sidebar__item ${
                      label === 'Evaluation lab'
                        ? 'hc-eval-sidebar__item--active'
                        : ''
                    }`}
                  >
                    <span className="hc-eval-sidebar__icon">{icon}</span>
                    <span>{label}</span>
                  </li>
                ))}
              </ul>
            </aside>

            <div className="hc-eval-main">
              <div className="hc-eval-topbar">
                <span className="hc-studio__crumb-muted">Development</span>
                <span className="hc-studio__crumb-sep">/</span>
                <span className="hc-studio__crumb-current">Evaluation lab</span>
                <span className="hc-eval-illustrative">Illustrative preview</span>
              </div>

              <div className="hc-eval-body">
                <div className="hc-eval-title">Evaluation lab</div>
                <div className="hc-eval-sub">
                  Measure extraction accuracy, validation reliability and
                  processing performance.
                </div>

                <div className="hc-eval-benchmark">
                  <div>
                    <div className="hc-eval-benchmark__label">
                      Selected benchmark
                    </div>
                    <div className="hc-eval-benchmark__val">
                      Invoice &amp; receipt evaluation
                    </div>
                  </div>
                  <span className="hc-eval-env">
                    <span className="hc-status-dot hc-status-dot--green" />
                    Test environment
                  </span>
                </div>

                <div className="hc-eval-metrics">
                  {METRIC_CARDS.map((label) => (
                    <div key={label} className="hc-eval-metric">
                      <div className="hc-eval-metric__title">{label}</div>
                      <div className="hc-eval-metric__sub">Measured per run</div>
                    </div>
                  ))}
                </div>

                <div className="hc-eval-panels">
                  <div className="hc-eval-panel">
                    <div className="hc-eval-panel__title">
                      Extraction accuracy by field
                    </div>
                    <div className="hc-eval-bars">
                      {ACCURACY_BARS.map((bar) => (
                        <div key={bar.label} className="hc-eval-bar-row">
                          <span className="hc-eval-bar-label">{bar.label}</span>
                          <span className="hc-eval-bar-track" aria-hidden="true">
                            <span
                              className="hc-eval-bar-fill"
                              style={{ width: bar.width }}
                            />
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="hc-eval-panel">
                    <div className="hc-eval-panel__title">Failure breakdown</div>
                    <ul className="hc-eval-failures">
                      {FAILURE_ITEMS.map((item) => (
                        <li key={item} className="hc-eval-failure-row">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="hc-eval-notice">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle
                      cx="8"
                      cy="8"
                      r="6.2"
                      stroke="currentColor"
                      strokeWidth="1.25"
                    />
                    <path
                      d="M8 7.2V11M8 5.2H8.01"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>
                    Evaluation runs are isolated from live accounting delivery.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Four Trust Features */}
          <div className="hc-trust__features">
            {TRUST_FEATURES.map((feat) => (
              <div key={feat.title} className="hc-trust__feature">
                <div className="hc-trust__feature-icon">{feat.icon}</div>
                <div className="hc-trust__feature-text">
                  <h3 className="hc-trust__feature-title">{feat.title}</h3>
                  <p className="hc-trust__feature-desc">{feat.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
