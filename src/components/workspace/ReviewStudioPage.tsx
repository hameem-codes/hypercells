import React, { useState } from 'react';
import { SegmentedBar } from '../shared/InteractiveUI';

interface ReviewStudioPageProps {
  onNavigate: (path: string) => void;
}

type StudioTab = 'details' | 'line-items' | 'validation' | 'mappings';
type MobilePane = 'document' | 'data';

const MINI_NAV = [
  { id: 'dashboard', path: '/workspace/dashboard', label: 'Dashboard' },
  { id: 'upload', path: '/workspace/upload', label: 'Upload' },
  { id: 'documents', path: '/workspace/documents', label: 'Documents' },
  { id: 'approvals', path: '/workspace/approvals', label: 'Approvals' },
  { id: 'deliveries', path: '/workspace/deliveries', label: 'Deliveries' },
];

export const ReviewStudioPage: React.FC<ReviewStudioPageProps> = ({
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('details');
  const [mobilePane, setMobilePane] = useState<MobilePane>('data');
  const [zoom, setZoom] = useState(100);
  const [supplierName, setSupplierName] = useState('ABC Enterprises');
  const [gstin, setGstin] = useState('29ABCDE1234F1Z5');
  const [invoiceNo, setInvoiceNo] = useState('ABC/2026/001');
  const [invoiceDate, setInvoiceDate] = useState('18 Dec 2026');
  const [placeOfSupply, setPlaceOfSupply] = useState('Karnataka (29)');
  const [docType, setDocType] = useState('Purchase invoice');
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="hc-rev">
      {/* Collapsed Icon-Only Sidebar (Desktop) */}
      <aside className="hc-rev-sidebar" aria-label="Workspace navigation">
        <a
          href="/"
          className="hc-rev-sidebar__logo"
          aria-label="hypercells. home"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2.2" y="2.2" width="8.2" height="8.2" rx="1.8" stroke="#E4ECE8" strokeWidth="1.6" />
            <rect x="13.6" y="2.2" width="8.2" height="8.2" rx="1.8" stroke="#E4ECE8" strokeWidth="1.6" />
            <rect x="2.2" y="13.6" width="8.2" height="8.2" rx="1.8" fill="#A8CDB9" stroke="#E4ECE8" strokeWidth="1.6" />
            <rect x="13.6" y="13.6" width="8.2" height="8.2" rx="1.8" stroke="#E4ECE8" strokeWidth="1.6" />
          </svg>
        </a>

        <div className="hc-rev-sidebar__nav">
          {MINI_NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`hc-rev-sidebar__btn ${
                item.id === 'documents' ? 'hc-rev-sidebar__btn--active' : ''
              }`}
              title={item.label}
              aria-label={item.label}
              onClick={() => onNavigate(item.path)}
            >
              <span className="hc-rev-sidebar__glyph" aria-hidden="true" />
            </button>
          ))}
        </div>

        <button
          type="button"
          className="hc-rev-sidebar__avatar"
          title="Syed Mateen"
          onClick={() => onNavigate('/workspace/account')}
        >
          SM
        </button>
      </aside>

      {/* Main Studio Shell */}
      <div className="hc-rev-main">
        {/* Topbar */}
        <header className="hc-rev-topbar">
          <div className="hc-ws-breadcrumb">
            <button
              type="button"
              className="hc-rev-mobile-back"
              aria-label="Back to documents"
              onClick={() => onNavigate('/workspace/documents')}
            >
              ←
            </button>
            <span className="hc-ws-breadcrumb__muted">Documents</span>
            <span className="hc-ws-breadcrumb__sep">/</span>
            <span className="hc-ws-breadcrumb__current">INV-2026-001</span>
          </div>
          <div className="hc-ws-connection" title="Tally status unavailable (preview)">
            <span className="hc-ws-dot hc-ws-dot--neutral" />
            <span className="hc-ws-connection__text">
              Tally status unavailable (preview)
            </span>
          </div>
        </header>

        {/* Document Header */}
        <div className="hc-rev-header">
          <div>
            <button
              type="button"
              className="hc-rev-back"
              onClick={() => onNavigate('/workspace/documents')}
            >
              ← Back to documents
            </button>
            <div className="hc-rev-title-row">
              <h1 className="hc-rev-doc-id">INV-2026-001</h1>
              <span className="hc-ws-status">
                <span className="hc-ws-dot hc-ws-dot--amber" />
                <span>Needs review</span>
              </span>
            </div>
            <div className="hc-rev-meta">
              ABC Enterprises · Purchase invoice · Revision 1
            </div>
          </div>

          <div className="hc-rev-header-controls">
            <span className="hc-rev-pager-label">Document 1 of 12</span>
            <button type="button" className="hc-rev-icon-btn" aria-label="Previous document" disabled>
              ‹
            </button>
            <button type="button" className="hc-rev-icon-btn" aria-label="Next document">
              ›
            </button>
            <button
              type="button"
              className="hc-rev-outline-btn"
              onClick={() => setNotice('Revision history backend is not connected in this preview.')}
            >
              View history
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Segmented Switch */}
        <div className="hc-rev-pane-switch" role="tablist" aria-label="Review studio view">
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'document'}
            className={`hc-rev-pane-btn ${
              mobilePane === 'document' ? 'hc-rev-pane-btn--active' : ''
            }`}
            onClick={() => setMobilePane('document')}
          >
            Original document
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'data'}
            className={`hc-rev-pane-btn ${
              mobilePane === 'data' ? 'hc-rev-pane-btn--active' : ''
            }`}
            onClick={() => setMobilePane('data')}
          >
            Extracted data (2)
          </button>
        </div>

        {/* Split Panels (Desktop) / Switched Panes (Tablet & Mobile) */}
        <div className="hc-rev-split">
          {/* Left Panel: Original Document Viewer */}
          <section
            className={`hc-rev-viewer ${
              mobilePane !== 'document' ? 'hc-rev-pane--hidden-mobile' : ''
            }`}
            aria-label="Original document viewer"
          >
            <div className="hc-rev-panel-head">
              <span className="hc-rev-panel-title">Original document</span>
              <span className="hc-rev-page-nav">‹ 1 / 1 ›</span>
              <div className="hc-rev-zoom">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setZoom((z) => Math.max(60, z - 10))}
                >
                  −
                </button>
                <span>{zoom}%</span>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setZoom((z) => Math.min(160, z + 10))}
                >
                  +
                </button>
              </div>
              <button
                type="button"
                className="hc-rev-fit-btn"
                onClick={() => setZoom(100)}
              >
                Fit page ↗
              </button>
            </div>

            <div className="hc-rev-viewer-canvas">
              <div
                className="hc-rev-paper"
                style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
              >
                <div className="hc-rev-paper__top">
                  <div className="hc-rev-paper__title">TAX INVOICE</div>
                  <div className="hc-rev-paper__copy">Original for recipient</div>
                </div>

                <div className="hc-rev-paper__parties">
                  <div>
                    <div className="hc-rev-paper__vendor">ABC Enterprises</div>
                    <div className="hc-rev-paper__muted">Bengaluru, Karnataka, India</div>
                  </div>
                  <div className="hc-rev-paper__meta">
                    <div>Invoice No: ABC/2026/001</div>
                    <div>Date: 18 Dec 2026</div>
                  </div>
                </div>

                <div className="hc-rev-paper__gstin">GSTIN: 29ABCDE1234F1Z5</div>

                <div className="hc-rev-paper__billto">
                  <div className="hc-rev-paper__label">BILL TO</div>
                  <div className="hc-rev-paper__client">Demo Trading Company</div>
                  <div className="hc-rev-paper__muted">Karnataka, India</div>
                </div>

                <div className="hc-table-wrap">
                  <table className="hc-rev-paper__table">
                    <thead>
                      <tr>
                        <th>Description</th>
                        <th style={{ textAlign: 'right' }}>Qty</th>
                        <th style={{ textAlign: 'right' }}>Rate</th>
                        <th style={{ textAlign: 'right' }}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Office supplies</td>
                        <td style={{ textAlign: 'right' }}>10</td>
                        <td style={{ textAlign: 'right' }}>500.00</td>
                        <td style={{ textAlign: 'right' }}>5,000.00</td>
                      </tr>
                      <tr>
                        <td>Computer accessories</td>
                        <td style={{ textAlign: 'right' }}>5</td>
                        <td style={{ textAlign: 'right' }}>1,000.00</td>
                        <td style={{ textAlign: 'right' }}>5,000.00</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="hc-rev-paper__totals">
                  <div><span>Subtotal</span><span>10,000.00</span></div>
                  <div><span>CGST (9%)</span><span>900.00</span></div>
                  <div><span>SGST (9%)</span><span>900.00</span></div>
                  <div className="hc-rev-paper__grand">
                    <span>Grand total</span>
                    <span>₹11,800.00</span>
                  </div>
                </div>

                <div className="hc-rev-paper__words">
                  Amount in words: Eleven thousand eight hundred rupees only.
                </div>
                <div className="hc-rev-paper__sign">Authorized signatory</div>
              </div>
            </div>
          </section>

          {/* Right Panel: Extracted Data Editor */}
          <section
            className={`hc-rev-editor ${
              mobilePane !== 'data' ? 'hc-rev-pane--hidden-mobile' : ''
            }`}
            aria-label="Extracted data editor"
          >
            <div className="hc-rev-panel-head">
              <span className="hc-rev-panel-title">Extracted data</span>
              <span className="hc-rev-saved">✓ Draft saved</span>
            </div>

            <div className="hc-rev-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'details'}
                className={`hc-rev-tab ${activeTab === 'details' ? 'hc-rev-tab--active' : ''}`}
                onClick={() => setActiveTab('details')}
              >
                Details
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'line-items'}
                className={`hc-rev-tab ${activeTab === 'line-items' ? 'hc-rev-tab--active' : ''}`}
                onClick={() => setActiveTab('line-items')}
              >
                Line items (2)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'validation'}
                className={`hc-rev-tab ${activeTab === 'validation' ? 'hc-rev-tab--active' : ''}`}
                onClick={() => setActiveTab('validation')}
              >
                Validation (2)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'mappings'}
                className={`hc-rev-tab ${activeTab === 'mappings' ? 'hc-rev-tab--active' : ''}`}
                onClick={() => setActiveTab('mappings')}
              >
                Mappings
              </button>
            </div>

            <div className="hc-rev-editor-body">
              {notice && (
                <div className="hc-upload-info-banner" role="status">
                  {notice}
                </div>
              )}

              {activeTab === 'details' && (
                <>
                  <div className="hc-rev-warning">
                    <div>
                      <div className="hc-rev-warning__title">
                        2 issues require attention
                      </div>
                      <div className="hc-rev-warning__sub">
                        Verify supplier GSTIN and resolve purchase ledger mapping.
                      </div>
                    </div>
                    <button
                      type="button"
                      className="hc-ws-action-link"
                      onClick={() => setActiveTab('validation')}
                    >
                      Review issues →
                    </button>
                  </div>

                  <div className="hc-rev-section-title">Supplier information</div>
                  <div className="hc-rev-form-grid">
                    <label className="hc-rev-field">
                      <span>Supplier name</span>
                      <input
                        className="hc-rev-input"
                        value={supplierName}
                        onChange={(e) => setSupplierName(e.target.value)}
                      />
                    </label>
                    <label className="hc-rev-field">
                      <span>Supplier GSTIN</span>
                      <input
                        className="hc-rev-input hc-rev-input--warn"
                        value={gstin}
                        onChange={(e) => setGstin(e.target.value)}
                      />
                      <span className="hc-rev-hint">
                        Low extraction confidence · Verify source
                      </span>
                    </label>
                    <label className="hc-rev-field">
                      <span>Invoice number</span>
                      <input
                        className="hc-rev-input"
                        value={invoiceNo}
                        onChange={(e) => setInvoiceNo(e.target.value)}
                      />
                    </label>
                    <label className="hc-rev-field">
                      <span>Invoice date</span>
                      <input
                        className="hc-rev-input"
                        value={invoiceDate}
                        onChange={(e) => setInvoiceDate(e.target.value)}
                      />
                    </label>
                    <label className="hc-rev-field">
                      <span>Place of supply</span>
                      <input
                        className="hc-rev-input"
                        value={placeOfSupply}
                        onChange={(e) => setPlaceOfSupply(e.target.value)}
                      />
                    </label>
                    <label className="hc-rev-field">
                      <span>Document type</span>
                      <input
                        className="hc-rev-input"
                        value={docType}
                        onChange={(e) => setDocType(e.target.value)}
                      />
                    </label>
                  </div>

                  <div className="hc-rev-section-title">Financial summary</div>
                  <div style={{ marginBottom: 10 }}>
                    <SegmentedBar
                      height={7}
                      ariaLabel="Invoice composition: Taxable ₹10,000, CGST ₹900, SGST ₹900"
                      items={[
                        { key: 'taxable', label: 'Taxable', value: 10000, color: '#38634E' },
                        { key: 'cgst', label: 'CGST', value: 900, color: '#A5C7A4' },
                        { key: 'sgst', label: 'SGST', value: 900, color: '#C7A15B' },
                      ]}
                    />
                  </div>
                  <div className="hc-rev-summary">
                    <div className="hc-rev-summary__row">
                      <span>Taxable amount</span>
                      <span>₹10,000.00</span>
                    </div>
                    <div className="hc-rev-summary__row">
                      <span>CGST</span>
                      <span>₹900.00</span>
                    </div>
                    <div className="hc-rev-summary__row">
                      <span>SGST</span>
                      <span>₹900.00</span>
                    </div>
                    <div className="hc-rev-summary__row">
                      <span>IGST</span>
                      <span>₹0.00</span>
                    </div>
                    <div className="hc-rev-summary__grand">
                      <span>Grand total</span>
                      <span>₹11,800.00</span>
                    </div>
                  </div>
                  <div className="hc-rev-check-ok">
                    <span className="hc-ws-dot hc-ws-dot--green" />
                    <span>Arithmetic checks passed</span>
                  </div>
                </>
              )}

              {activeTab === 'line-items' && (
                <div className="hc-ws-card">
                  <div className="hc-table-wrap">
                    <table className="hc-ws-table">
                      <thead>
                        <tr>
                          <th>Description</th>
                          <th style={{ textAlign: 'right' }}>Qty</th>
                          <th style={{ textAlign: 'right' }}>Rate</th>
                          <th style={{ textAlign: 'right' }}>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>Office supplies</td>
                          <td style={{ textAlign: 'right' }}>10</td>
                          <td style={{ textAlign: 'right' }}>₹500.00</td>
                          <td style={{ textAlign: 'right' }}>₹5,000.00</td>
                        </tr>
                        <tr>
                          <td>Computer accessories</td>
                          <td style={{ textAlign: 'right' }}>5</td>
                          <td style={{ textAlign: 'right' }}>₹1,000.00</td>
                          <td style={{ textAlign: 'right' }}>₹5,000.00</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'validation' && (
                <div className="hc-rev-issues">
                  <div className="hc-rev-warning">
                    <div>
                      <div className="hc-rev-warning__title">Supplier GSTIN confidence low</div>
                      <div className="hc-rev-warning__sub">Verify 29ABCDE1234F1Z5 against the original invoice.</div>
                    </div>
                  </div>
                  <div className="hc-rev-warning">
                    <div>
                      <div className="hc-rev-warning__title">Purchase ledger mapping missing</div>
                      <div className="hc-rev-warning__sub">Select a target ledger in the Mappings tab before approval.</div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'mappings' && (
                <div className="hc-upload-info-banner">
                  Accounting ledger mappings require an authorized company connection.
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Bottom Action Bar (Sticky on Mobile) */}
        <footer className="hc-rev-footer">
          <div className="hc-rev-footer__info">
            <div className="hc-rev-footer__issues">
              <span className="hc-ws-dot hc-ws-dot--amber" />
              <span>2 unresolved issues</span>
            </div>
            <div className="hc-rev-footer__sub">
              Resolve required checks before requesting approval.
            </div>
          </div>

          <div className="hc-rev-footer__actions">
            <button
              type="button"
              className="hc-rev-outline-btn"
              onClick={() => setNotice('Draft save endpoint is not connected in this preview.')}
            >
              Save draft
            </button>
            <button
              type="button"
              className="hc-rev-outline-btn"
              onClick={() => setNotice('Validation endpoint is not connected in this preview.')}
            >
              Run validation
            </button>
            <button
              type="button"
              className="hc-ws-primary-btn"
              disabled
              title="Resolve blocking validation issues before requesting approval"
            >
              Request approval →
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
