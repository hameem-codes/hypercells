import React, { useState } from 'react';
import { MobileShowcasePreview } from './MobileShowcasePreview';

type TabId =
  | 'dashboard'
  | 'document-review'
  | 'approvals'
  | 'deliveries'
  | 'audit-logs';

interface ShowcaseTab {
  id: TabId;
  label: string;
  image: string;
  alt: string;
  caption: string;
  subcaption?: string;
  icon: React.ReactNode;
}

const TABS: ShowcaseTab[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    image: '/wireframes/dashboard.jpg',
    alt: 'Hypercells Dashboard wireframe preview with illustrative documents and metrics',
    caption: 'See your documents, approvals and accounting activity in one place.',
    subcaption: 'Illustrative demonstration data.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="2.8" y="2.8" width="6.2" height="6.2" rx="1.4" stroke="currentColor" strokeWidth="1.5" />
        <rect x="11" y="2.8" width="6.2" height="6.2" rx="1.4" stroke="currentColor" strokeWidth="1.5" />
        <rect x="2.8" y="11" width="6.2" height="6.2" rx="1.4" stroke="currentColor" strokeWidth="1.5" />
        <rect x="11" y="11" width="6.2" height="6.2" rx="1.4" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    id: 'document-review',
    label: 'Document review',
    image: '/wireframes/document-review.jpg',
    alt: 'Hypercells Document Review Studio wireframe preview with side-by-side invoice and extracted data',
    caption: 'Review the source. Verify the data. Resolve every discrepancy.',
    subcaption: 'Side-by-side document review with field-level validation. Illustrative demonstration data.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M5.5 2.5H11.5L15.5 6.5V16.5C15.5 17.05 15.05 17.5 14.5 17.5H5.5C4.95 17.5 4.5 17.05 4.5 16.5V3.5C4.5 2.95 4.95 2.5 5.5 2.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M11 2.5V7H15.5" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'approvals',
    label: 'Approvals',
    image: '/wireframes/approvals.jpg',
    alt: 'Hypercells Approval Centre wireframe preview with pending requests and validation summary',
    caption: 'Keep financial decisions in the hands of authorized users.',
    subcaption: 'Illustrative demonstration data.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M10 2.5L16.2 5V9.8C16.2 13.7 13.5 16.5 10 17.8C6.5 16.5 3.8 13.7 3.8 9.8V5L10 2.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M7.3 10L9.2 11.9L12.9 8.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'deliveries',
    label: 'Deliveries',
    image: '/wireframes/deliveries.jpg',
    alt: 'Hypercells Delivery and Reconciliation Centre wireframe preview',
    caption: 'Track approved records from authorization to accounting delivery.',
    subcaption: 'Illustrative demonstration data.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M17.2 2.8L9.2 10.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M17.2 2.8L12.1 17.2L9.2 10.8L2.8 7.9L17.2 2.8Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'audit-logs',
    label: 'Audit logs',
    image: '/wireframes/audit-logs.jpg',
    alt: 'Hypercells Audit Logs Centre wireframe preview with traceable events',
    caption: 'Follow every revision, approval and delivery through a traceable history.',
    subcaption: 'Illustrative demonstration data.',
    icon: (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <circle cx="10" cy="10" r="7.2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M10 6V10L12.8 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

export const WorkspaceShowcase: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('document-review');
  const current = TABS.find((t) => t.id === activeTab) ?? TABS[1];

  return (
    <section
      id="integrations"
      className="hc-showcase"
      aria-labelledby="hc-showcase-heading"
    >
      <div className="hc-showcase__backdrop" aria-hidden="true" />

      <div className="hc-showcase__inner">
        <header className="hc-showcase__header">
          <h2 id="hc-showcase-heading" className="hc-showcase__heading">
            <span className="hc-showcase__heading-line">
              Every document. Every decision.
            </span>
            <span className="hc-showcase__heading-line hc-showcase__heading-accent">
              One workspace.
            </span>
          </h2>
          <p className="hc-showcase__desc">
            Review financial data, resolve discrepancies and manage accounting
            deliveries from a single workspace.
          </p>
        </header>

        <div
          className="hc-showcase__tabs"
          role="tablist"
          aria-label="Workspace views"
        >
          {TABS.map((tab) => {
            const isSelected = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`showcase-panel-${tab.id}`}
                id={`showcase-tab-${tab.id}`}
                className={`hc-showcase__tab ${
                  isSelected ? 'hc-showcase__tab--active' : ''
                }`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div
          id={`showcase-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`showcase-tab-${activeTab}`}
          className="hc-showcase__frame"
        >
          <img
            key={current.id}
            src={current.image}
            alt={current.alt}
            className="hc-showcase__img"
          />
        </div>

        <div className="hc-showcase__mobile-preview">
          <MobileShowcasePreview activeTab={activeTab} />
        </div>

        <div className="hc-showcase__caption">
          <div className="hc-showcase__caption-title">{current.caption}</div>
          {current.subcaption && (
            <div className="hc-showcase__caption-sub">{current.subcaption}</div>
          )}
        </div>
      </div>
    </section>
  );
};
