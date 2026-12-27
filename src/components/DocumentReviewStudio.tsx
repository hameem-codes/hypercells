import React from 'react';
import { HypercellsLogo } from './HypercellsLogo';

const Icon = {
  dashboard: (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M3 9.5L10 3.5L17 9.5V16.5C17 17.05 16.55 17.5 16 17.5H4C3.45 17.5 3 17.05 3 16.5V9.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M7.5 17.5V12H12.5V17.5" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  ),
  upload: (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M10 13V4M10 4L6.5 7.5M10 4L13.5 7.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3.5 13V15.5C3.5 16.33 4.17 17 5 17H15C15.83 17 16.5 16.33 16.5 15.5V13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  ),
  documents: (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M5.5 2.5H11.5L15.5 6.5V16.5C15.5 17.05 15.05 17.5 14.5 17.5H5.5C4.95 17.5 4.5 17.05 4.5 16.5V3.5C4.5 2.95 4.95 2.5 5.5 2.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M11 2.5V7H15.5" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  ),
  approvals: (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="3.5" y="3.5" width="13" height="13" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <path d="M6.8 10.2L9 12.4L13.5 7.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  deliveries: (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M2.5 6.5H11.5V14.5H2.5V6.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M11.5 9H15L17.5 11.8V14.5H11.5V9Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="6" cy="14.8" r="1.5" fill="#192F28" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="14.2" cy="14.8" r="1.5" fill="#192F28" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  ),
  mappings: (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="6" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
      <rect x="11" y="3" width="6" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
      <rect x="3" y="11" width="6" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
      <rect x="11" y="11" width="6" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  ),
  integrations: (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M8.5 11.5L11.5 8.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M6.5 13.5L5.2 14.8C4 16 2.5 14.5 3.7 13.3L6 11C7.2 9.8 8.7 11.3 7.5 12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M13.5 6.5L14.8 5.2C16 4 17.5 5.5 16.3 6.7L14 9C12.8 10.2 11.3 8.7 12.5 7.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  ),
  audit: (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="4" y="3" width="12" height="14" rx="1.8" stroke="currentColor" strokeWidth="1.4" />
      <path d="M7 7H13M7 10.5H13M7 14H10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  ),
  settings: (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="2.6" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10 3.2V5M10 15V16.8M3.2 10H5M15 10H16.8M5.2 5.2L6.5 6.5M13.5 13.5L14.8 14.8M14.8 5.2L13.5 6.5M6.5 13.5L5.2 14.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  ),
  bell: (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M10 3C7.2 3 5.2 5.1 5.2 7.8V11.2L3.8 13.5H16.2L14.8 11.2V7.8C14.8 5.1 12.8 3 10 3Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M8.3 15.2C8.6 16 9.2 16.5 10 16.5C10.8 16.5 11.4 16 11.7 15.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  ),
  chevronDown: (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4.5 6.5L8 10L11.5 6.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  calendar: (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="2.2" y="3.2" width="11.6" height="10.6" rx="1.6" stroke="currentColor" strokeWidth="1.25" />
      <path d="M5.2 1.8V4.2M10.8 1.8V4.2M2.2 6.5H13.8" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  ),
  warningCircle: (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10 6.8V10.5M10 13.4H10.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ),
};

export const DocumentReviewStudio: React.FC = () => {
  return (
    <div
      id="workspace-preview"
      className="hc-studio"
      role="region"
      aria-label="Hypercells Document Review Studio demonstration preview"
    >
      {/* Sidebar */}
      <aside className="hc-sidebar" aria-label="Workspace navigation preview">
        <div className="hc-sidebar__brand">
          <HypercellsLogo variant="light" size={20} />
        </div>

        <div className="hc-workspace-switcher">
          <span className="hc-workspace-switcher__avatar">A</span>
          <span className="hc-workspace-switcher__meta">
            <span className="hc-workspace-switcher__name">ABC Enterprises</span>
            <span className="hc-workspace-switcher__role">Workspace</span>
          </span>
          <span className="hc-workspace-switcher__chevron">{Icon.chevronDown}</span>
        </div>

        <div className="hc-sidebar__section">
          <div className="hc-sidebar__label">WORKSPACE</div>
          <ul className="hc-sidebar__nav">
            <li className="hc-sidebar__item">
              {Icon.dashboard}
              <span>Dashboard</span>
            </li>
            <li className="hc-sidebar__item">
              {Icon.upload}
              <span>Upload documents</span>
            </li>
            <li className="hc-sidebar__item hc-sidebar__item--active">
              {Icon.documents}
              <span>Documents</span>
            </li>
            <li className="hc-sidebar__item">
              {Icon.approvals}
              <span>Approvals</span>
              <span className="hc-sidebar__badge">8</span>
            </li>
            <li className="hc-sidebar__item">
              {Icon.deliveries}
              <span>Deliveries</span>
            </li>
          </ul>
        </div>

        <div className="hc-sidebar__section">
          <div className="hc-sidebar__label">MANAGEMENT</div>
          <ul className="hc-sidebar__nav">
            <li className="hc-sidebar__item">
              {Icon.mappings}
              <span>Learned mappings</span>
            </li>
            <li className="hc-sidebar__item">
              {Icon.integrations}
              <span>Integrations</span>
            </li>
            <li className="hc-sidebar__item">
              {Icon.audit}
              <span>Audit logs</span>
            </li>
            <li className="hc-sidebar__item">
              {Icon.settings}
              <span>Settings</span>
            </li>
          </ul>
        </div>

        <div className="hc-sidebar__profile">
          <span className="hc-sidebar__profile-avatar">SM</span>
          <span className="hc-sidebar__profile-meta">
            <span className="hc-sidebar__profile-name">Syed Mateen</span>
            <span className="hc-sidebar__profile-role">Administrator</span>
          </span>
        </div>
      </aside>

      {/* Main Application Surface */}
      <div className="hc-studio__main">
        {/* Top Breadcrumb Bar */}
        <div className="hc-studio__topbar">
          <div className="hc-studio__breadcrumb">
            <span className="hc-studio__crumb-muted">Documents</span>
            <span className="hc-studio__crumb-sep">/</span>
            <span className="hc-studio__crumb-current">Review studio</span>
          </div>
          <div className="hc-studio__status-group">
            <span className="hc-studio__connection">
              <span className="hc-status-dot hc-status-dot--green" />
              Tally connected
            </span>
            <span className="hc-studio__bell" aria-hidden="true">
              {Icon.bell}
            </span>
          </div>
        </div>

        {/* Document Header */}
        <div className="hc-studio__header">
          <span className="hc-studio__back">← Back to documents</span>
          <div className="hc-studio__title-row">
            <span className="hc-studio__doc-title">INV-2026-001</span>
            <span className="hc-pill hc-pill--warning">
              <span className="hc-status-dot hc-status-dot--amber" />
              Needs review
            </span>
          </div>
          <div className="hc-studio__subtitle">
            ABC Enterprises · Purchase invoice · Revision 1
          </div>
        </div>

        {/* Split Content Workspace */}
        <div className="hc-studio__body">
          {/* Left Panel: Original Document */}
          <section className="hc-panel hc-panel--doc" aria-label="Original document">
            <div className="hc-panel__header">
              <span className="hc-panel__title">Original document</span>
              <span className="hc-doc-page">1 / 1</span>
              <div className="hc-zoom-controls" aria-hidden="true">
                <span className="hc-zoom-btn">−</span>
                <span className="hc-zoom-val">100%</span>
                <span className="hc-zoom-btn">+</span>
              </div>
            </div>

            <div className="hc-invoice-card">
              <div className="hc-invoice-card__heading">TAX INVOICE</div>

              <div className="hc-invoice-card__top">
                <div>
                  <div className="hc-invoice-card__vendor">ABC Enterprises</div>
                  <div className="hc-invoice-card__addr">
                    Bengaluru, Karnataka, India
                  </div>
                </div>
                <div className="hc-invoice-card__meta">
                  <div>Invoice: ABC/2026/001</div>
                  <div>18 Dec 2026</div>
                </div>
              </div>

              <div className="hc-invoice-card__gstin">
                GSTIN: 29ABCDE1234F1Z5
              </div>

              <div className="hc-invoice-card__billto">
                <div className="hc-invoice-card__label">Bill to</div>
                <div className="hc-invoice-card__client">Demo Trading Company</div>
              </div>

              <table className="hc-invoice-table">
                <thead>
                  <tr>
                    <th align="left">Description</th>
                    <th align="right">Qty</th>
                    <th align="right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Office supplies</td>
                    <td align="right">10</td>
                    <td align="right">₹5,000.00</td>
                  </tr>
                  <tr>
                    <td>Computer accessories</td>
                    <td align="right">5</td>
                    <td align="right">₹5,000.00</td>
                  </tr>
                </tbody>
              </table>

              <div className="hc-invoice-totals">
                <div className="hc-invoice-totals__row">
                  <span>Subtotal</span>
                  <span>₹10,000.00</span>
                </div>
                <div className="hc-invoice-totals__row">
                  <span>GST</span>
                  <span>₹1,800.00</span>
                </div>
                <div className="hc-invoice-totals__row hc-invoice-totals__row--grand">
                  <span>Grand total</span>
                  <span>₹11,800.00</span>
                </div>
              </div>
            </div>
          </section>

          {/* Right Panel: Extracted Data */}
          <section className="hc-panel hc-panel--data" aria-label="Extracted data">
            <div className="hc-panel__header">
              <span className="hc-panel__title">Extracted data</span>
              <span className="hc-draft-saved">✓ Draft saved</span>
            </div>

            <div className="hc-tabs" role="tablist" aria-label="Extracted data sections">
              <span className="hc-tab hc-tab--active" role="tab" aria-selected="true">
                Details
              </span>
              <span className="hc-tab" role="tab" aria-selected="false">
                Line items (2)
              </span>
              <span className="hc-tab" role="tab" aria-selected="false">
                Validation (2)
              </span>
              <span className="hc-tab" role="tab" aria-selected="false">
                Mappings
              </span>
            </div>

            <div className="hc-alert hc-alert--warning">
              <span className="hc-alert__icon">{Icon.warningCircle}</span>
              <div>
                <div className="hc-alert__title">2 issues require attention</div>
                <div className="hc-alert__desc">
                  Verify supplier GSTIN and purchase ledger mapping.
                </div>
              </div>
            </div>

            <div className="hc-form-section">
              <div className="hc-form-section__title">Supplier information</div>
              <div className="hc-form-grid">
                <div className="hc-field">
                  <span className="hc-field__label">Supplier name</span>
                  <div className="hc-field__input">ABC Enterprises</div>
                </div>
                <div className="hc-field">
                  <span className="hc-field__label">Supplier GSTIN</span>
                  <div className="hc-field__input hc-field__input--warning">
                    29ABCDE1234F1Z5
                  </div>
                </div>
                <div className="hc-field">
                  <span className="hc-field__label">Invoice number</span>
                  <div className="hc-field__input">ABC/2026/001</div>
                </div>
                <div className="hc-field">
                  <span className="hc-field__label">Invoice date</span>
                  <div className="hc-field__input hc-field__input--icon">
                    <span>18 Dec 2026</span>
                    {Icon.calendar}
                  </div>
                </div>
                <div className="hc-field">
                  <span className="hc-field__label">Place of supply</span>
                  <div className="hc-field__input">Karnataka (29)</div>
                </div>
                <div className="hc-field">
                  <span className="hc-field__label">Document type</span>
                  <div className="hc-field__input hc-field__input--icon">
                    <span>Purchase invoice</span>
                    {Icon.chevronDown}
                  </div>
                </div>
              </div>
            </div>

            <div className="hc-summary-section">
              <div className="hc-form-section__title">Financial summary</div>
              <div className="hc-summary-row">
                <span>Taxable amount</span>
                <span>₹10,000.00</span>
              </div>
              <div className="hc-summary-row">
                <span>CGST</span>
                <span>₹900.00</span>
              </div>
              <div className="hc-summary-row">
                <span>SGST</span>
                <span>₹900.00</span>
              </div>
              <div className="hc-summary-row hc-summary-row--grand">
                <span>Grand total</span>
                <span>₹11,800.00</span>
              </div>
            </div>
          </section>
        </div>

        {/* Bottom Action Bar */}
        <footer className="hc-studio__footer">
          <div className="hc-studio__footer-status">
            <div className="hc-studio__issues-title">
              <span className="hc-status-dot hc-status-dot--amber" />2 unresolved
              issues
            </div>
            <div className="hc-studio__issues-sub">
              Resolve required checks before requesting approval.
            </div>
          </div>

          <div className="hc-studio__footer-actions">
            <button type="button" className="hc-btn hc-btn--outline">
              Save draft
            </button>
            <button type="button" className="hc-btn hc-btn--outline">
              Run validation
            </button>
            <button
              type="button"
              className="hc-btn hc-btn--primary"
              aria-disabled="true"
              title="Demonstration preview — resolve blocking validation issues before requesting approval"
            >
              <span>Request approval</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
