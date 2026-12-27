import React from 'react';

const IntegrationIcons = {
  tally: (
    <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M7.5 9H24.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M16 9V24.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M12.8 24.5H19.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7.5 9V11.5M24.5 9V11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ),
  csv: (
    <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="5.5" y="6.5" width="21" height="19" rx="2.2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.5 12.2H26.5M5.5 18H26.5M12.5 12.2V25.5M19.5 12.2V25.5" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  ),
  rest: (
    <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M11 10.5L5.5 16L11 21.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M21 10.5L26.5 16L21 21.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M18.2 8.5L13.8 23.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ),
  mcp: (
    <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M16 6.5L26.5 12L16 17.5L5.5 12L16 6.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M5.5 16.5L16 22L26.5 16.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.5 21L16 26.5L26.5 21" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

const BOTTOM_ITEMS = [
  {
    title: 'Tally',
    description:
      'Deliver approved purchase invoices directly to your accounting company.',
    icon: IntegrationIcons.tally,
  },
  {
    title: 'CSV export',
    description:
      'Generate structured financial records for compatible accounting systems.',
    icon: IntegrationIcons.csv,
  },
  {
    title: 'REST API',
    description:
      'Integrate external applications through authenticated service endpoints.',
    icon: IntegrationIcons.rest,
  },
  {
    title: 'Model Context Protocol',
    description:
      'Access supported workflows through compatible MCP clients while retaining financial controls.',
    icon: IntegrationIcons.mcp,
  },
];

export const IntegrationsSection: React.FC = () => {
  return (
    <section
      id="integrations-overview"
      className="hc-integrations"
      aria-labelledby="hc-integrations-heading"
    >
      <div className="hc-integrations__hero-band">
        <div className="hc-integrations__backdrop" aria-hidden="true" />

        <div className="hc-integrations__header">
          <h2 id="hc-integrations-heading" className="hc-integrations__heading">
            <span className="hc-integrations__heading-line">
              Fits into the way
            </span>
            <span className="hc-integrations__heading-line hc-integrations__heading-accent">
              you already work.
            </span>
          </h2>
          <p className="hc-integrations__desc">
            Connect your accounting workflow without replacing your existing
            systems.
          </p>
        </div>

        {/* Central Integration Diagram */}
        <div className="hc-diagram" aria-label="Hypercells integration diagram">
          {/* Left Column: Accounting destinations */}
          <div className="hc-diagram__col">
            <div className="hc-diagram__label">
              <span className="hc-diagram__label-line" aria-hidden="true" />
              <span>Accounting destinations</span>
              <span className="hc-diagram__label-line" aria-hidden="true" />
            </div>

            <div className="hc-diagram__cards">
              <div className="hc-int-card">
                <div className="hc-int-card__icon">{IntegrationIcons.tally}</div>
                <div className="hc-int-card__text">
                  <div className="hc-int-card__title">Tally</div>
                  <div className="hc-int-card__sub">Accounting delivery</div>
                </div>
              </div>

              <div className="hc-int-card">
                <div className="hc-int-card__icon">{IntegrationIcons.csv}</div>
                <div className="hc-int-card__text">
                  <div className="hc-int-card__title">CSV export</div>
                  <div className="hc-int-card__sub">Structured records</div>
                </div>
              </div>
            </div>
          </div>

          {/* Left SVG Connector */}
          <svg
            className="hc-diagram__connector"
            viewBox="0 0 84 210"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M6 47H34C42 47 42 55 42 63V95C42 103 50 105 58 105H84"
              stroke="#5E7A69"
              strokeWidth="1.25"
            />
            <path
              d="M6 163H34C42 163 42 155 42 147V115C42 107 50 105 58 105H84"
              stroke="#5E7A69"
              strokeWidth="1.25"
            />
            <circle cx="5" cy="47" r="3.5" fill="#F7F7F2" stroke="#397654" strokeWidth="1.4" />
            <circle cx="5" cy="163" r="3.5" fill="#F7F7F2" stroke="#397654" strokeWidth="1.4" />
          </svg>

          {/* Center Hub */}
          <div className="hc-hub">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="2.2" y="2.2" width="8.2" height="8.2" rx="1.8" stroke="#EAF2EE" strokeWidth="1.6" />
              <rect x="13.6" y="2.2" width="8.2" height="8.2" rx="1.8" stroke="#EAF2EE" strokeWidth="1.6" />
              <rect x="2.2" y="13.6" width="8.2" height="8.2" rx="1.8" fill="#397654" stroke="#EAF2EE" strokeWidth="1.6" />
              <rect x="13.6" y="13.6" width="8.2" height="8.2" rx="1.8" stroke="#EAF2EE" strokeWidth="1.6" />
            </svg>
            <div className="hc-hub__wordmark">hypercells.</div>
            <div className="hc-hub__sub">Controlled workflow</div>
          </div>

          {/* Right SVG Connector */}
          <svg
            className="hc-diagram__connector"
            viewBox="0 0 84 210"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M0 105H26C34 105 42 103 42 95V63C42 55 42 47 50 47H78"
              stroke="#5E7A69"
              strokeWidth="1.25"
            />
            <path
              d="M0 105H26C34 105 42 107 42 115V147C42 155 42 163 50 163H78"
              stroke="#5E7A69"
              strokeWidth="1.25"
            />
            <circle cx="79" cy="47" r="3.5" fill="#F7F7F2" stroke="#397654" strokeWidth="1.4" />
            <circle cx="79" cy="163" r="3.5" fill="#F7F7F2" stroke="#397654" strokeWidth="1.4" />
          </svg>

          {/* Right Column: Developer access */}
          <div className="hc-diagram__col">
            <div className="hc-diagram__label">
              <span className="hc-diagram__label-line" aria-hidden="true" />
              <span>Developer access</span>
              <span className="hc-diagram__label-line" aria-hidden="true" />
            </div>

            <div className="hc-diagram__cards">
              <div className="hc-int-card">
                <div className="hc-int-card__icon">{IntegrationIcons.rest}</div>
                <div className="hc-int-card__text">
                  <div className="hc-int-card__title">REST API</div>
                  <div className="hc-int-card__sub">Application access</div>
                </div>
              </div>

              <div className="hc-int-card">
                <div className="hc-int-card__icon">{IntegrationIcons.mcp}</div>
                <div className="hc-int-card__text">
                  <div className="hc-int-card__title">MCP</div>
                  <div className="hc-int-card__sub">Compatible AI clients</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Visible bridge & lake breathing space */}
        <div className="hc-integrations__bridge-space" aria-hidden="true" />
      </div>

      {/* Bottom 4 Descriptive Columns */}
      <div className="hc-integrations__bottom">
        <div className="hc-integrations__grid">
          {BOTTOM_ITEMS.map((item) => (
            <div key={item.title} className="hc-int-col">
              <div className="hc-int-col__icon">{item.icon}</div>
              <div className="hc-int-col__text">
                <h3 className="hc-int-col__title">{item.title}</h3>
                <p className="hc-int-col__desc">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
