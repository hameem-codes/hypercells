import React, { useState } from 'react';

export const MobileHeroPreview: React.FC = () => {
  const [pane, setPane] = useState<'doc' | 'data'>('data');

  return (
    <div
      className="hc-mstudio"
      role="region"
      aria-label="Hypercells mobile Review Studio demonstration preview"
    >
      {/* Top Bar */}
      <div className="hc-mstudio__bar">
        <span className="hc-mstudio__bar-title">Review Studio</span>
        <span className="hc-mstudio__conn">
          <span className="hc-status-dot hc-status-dot--green" />
          Tally (Demo)
        </span>
      </div>

      {/* Invoice Header */}
      <div className="hc-mstudio__head">
        <div className="hc-mstudio__title-row">
          <span className="hc-mstudio__id">INV-2026-001</span>
          <span className="hc-pill hc-pill--warning">
            <span className="hc-status-dot hc-status-dot--amber" />
            Needs review
          </span>
        </div>
        <div className="hc-mstudio__meta">
          ABC Enterprises · Purchase invoice · Revision 1
        </div>
      </div>

      {/* View Switch */}
      <div className="hc-mstudio__switch" role="tablist" aria-label="Preview mode">
        <button
          type="button"
          role="tab"
          aria-selected={pane === 'doc'}
          className={`hc-mstudio__tab ${pane === 'doc' ? 'hc-mstudio__tab--active' : ''}`}
          onClick={() => setPane('doc')}
        >
          Original document
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pane === 'data'}
          className={`hc-mstudio__tab ${pane === 'data' ? 'hc-mstudio__tab--active' : ''}`}
          onClick={() => setPane('data')}
        >
          Extracted data
        </button>
      </div>

      {pane === 'data' ? (
        <div className="hc-mstudio__body">
          <div className="hc-mstudio__warn">
            <span className="hc-status-dot hc-status-dot--amber" />
            <div>
              <div className="hc-mstudio__warn-title">2 issues require attention</div>
              <div className="hc-mstudio__warn-sub">
                Verify supplier GSTIN and purchase ledger mapping.
              </div>
            </div>
          </div>

          <div className="hc-mstudio__kv-grid">
            <div className="hc-mstudio__kv">
              <span className="hc-mstudio__label">Supplier name</span>
              <span className="hc-mstudio__val">ABC Enterprises</span>
            </div>
            <div className="hc-mstudio__kv">
              <span className="hc-mstudio__label">Invoice number</span>
              <span className="hc-mstudio__val">ABC/2026/001</span>
            </div>
          </div>

          <div className="hc-mstudio__totals">
            <div className="hc-mstudio__trow">
              <span>Taxable amount</span>
              <span>₹10,000.00</span>
            </div>
            <div className="hc-mstudio__trow">
              <span>GST (CGST + SGST)</span>
              <span>₹1,800.00</span>
            </div>
            <div className="hc-mstudio__trow hc-mstudio__trow--grand">
              <span>Grand total</span>
              <span>₹11,800.00</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="hc-mstudio__body">
          <div className="hc-mstudio__invoice">
            <div className="hc-mstudio__inv-head">
              <span>TAX INVOICE</span>
              <span className="hc-mstudio__label">18 Dec 2026</span>
            </div>
            <div className="hc-mstudio__inv-vendor">ABC Enterprises</div>
            <div className="hc-mstudio__inv-gstin">GSTIN: 29ABCDE1234F1Z5</div>
            <div className="hc-mstudio__trow">
              <span>Office supplies (10)</span>
              <span>₹5,000.00</span>
            </div>
            <div className="hc-mstudio__trow">
              <span>Computer accessories (5)</span>
              <span>₹5,000.00</span>
            </div>
            <div className="hc-mstudio__trow hc-mstudio__trow--grand">
              <span>Grand total</span>
              <span>₹11,800.00</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
