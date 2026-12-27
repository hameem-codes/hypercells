import React, { useState } from 'react';

type TabId =
  | 'dashboard'
  | 'document-review'
  | 'approvals'
  | 'deliveries'
  | 'audit-logs';

export const MobileShowcasePreview: React.FC<{ activeTab: TabId }> = ({
  activeTab,
}) => {
  const [pane, setPane] = useState<'doc' | 'data'>('data');

  return (
    <div
      className="hc-mshow"
      role="region"
      aria-label={`Mobile ${activeTab} demonstration preview`}
    >
      <div className="hc-mshow__bar">
        <span className="hc-mshow__bar-title">
          {activeTab === 'dashboard' && 'Dashboard'}
          {activeTab === 'document-review' && 'INV-2026-001'}
          {activeTab === 'approvals' && 'Approvals'}
          {activeTab === 'deliveries' && 'Deliveries'}
          {activeTab === 'audit-logs' && 'Audit logs'}
        </span>
        <span className="hc-mstudio__conn">
          <span className="hc-status-dot hc-status-dot--green" />
          Demo
        </span>
      </div>

      {activeTab === 'dashboard' && (
        <div className="hc-mshow__body">
          <div className="hc-mshow__kpi-grid">
            <div className="hc-mshow__kpi">
              <span className="hc-mstudio__label">Pending review</span>
              <span className="hc-mshow__kpi-val">12</span>
            </div>
            <div className="hc-mshow__kpi">
              <span className="hc-mstudio__label">Awaiting approval</span>
              <span className="hc-mshow__kpi-val">8</span>
            </div>
            <div className="hc-mshow__kpi">
              <span className="hc-mstudio__label">Posted (Tally)</span>
              <span className="hc-mshow__kpi-val">96</span>
            </div>
            <div className="hc-mshow__kpi">
              <span className="hc-mstudio__label">Reconciliation</span>
              <span className="hc-mshow__kpi-val hc-mshow__kpi-val--amber">2</span>
            </div>
          </div>
          <div className="hc-mshow__list">
            <div className="hc-mshow__list-row">
              <span>INV-2026-001 · ABC Enterprises</span>
              <span className="hc-mshow__amt">₹11,800</span>
            </div>
            <div className="hc-mshow__list-row">
              <span>INV-2026-003 · Metro Supplies</span>
              <span className="hc-mshow__amt">₹8,200</span>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'document-review' && (
        <div className="hc-mshow__body">
          <div className="hc-mstudio__head" style={{ padding: 0, border: 'none' }}>
            <div className="hc-mstudio__title-row">
              <span className="hc-mstudio__id">ABC Enterprises</span>
              <span className="hc-pill hc-pill--warning">
                <span className="hc-status-dot hc-status-dot--amber" />
                Needs review
              </span>
            </div>
            <div className="hc-mstudio__meta">
              ABC/2026/001 · 18 Dec 2026 · Rev 1
            </div>
          </div>

          <div className="hc-mstudio__switch" role="tablist" style={{ margin: 0 }}>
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
            <>
              <div className="hc-mstudio__warn">
                <span className="hc-status-dot hc-status-dot--amber" />
                <div>
                  <div className="hc-mstudio__warn-title">
                    2 issues require attention
                  </div>
                  <div className="hc-mstudio__warn-sub">
                    Verify supplier GSTIN and purchase ledger mapping.
                  </div>
                </div>
              </div>
              <div className="hc-mstudio__totals">
                <div className="hc-mstudio__trow">
                  <span>Supplier GSTIN</span>
                  <span>29ABCDE1234F1Z5</span>
                </div>
                <div className="hc-mstudio__trow">
                  <span>Taxable amount</span>
                  <span>₹10,000.00</span>
                </div>
                <div className="hc-mstudio__trow">
                  <span>CGST + SGST</span>
                  <span>₹900 + ₹900</span>
                </div>
                <div className="hc-mstudio__trow hc-mstudio__trow--grand">
                  <span>Grand total</span>
                  <span>₹11,800.00</span>
                </div>
              </div>
              <button
                type="button"
                className="hc-mshow__disabled-btn"
                disabled
                aria-disabled="true"
              >
                Request approval (2 unresolved issues)
              </button>
            </>
          ) : (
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
          )}
        </div>
      )}

      {activeTab === 'approvals' && (
        <div className="hc-mshow__body">
          <div className="hc-mstudio__title-row">
            <span className="hc-mstudio__id">INV-2026-003</span>
            <span className="hc-pill hc-pill--warning">Awaiting approval</span>
          </div>
          <div className="hc-mstudio__meta">
            Metro Supplies · Tally · Revision 2
          </div>
          <div className="hc-mstudio__totals">
            <div className="hc-mstudio__trow">
              <span>Taxable amount</span>
              <span>₹7,000.00</span>
            </div>
            <div className="hc-mstudio__trow">
              <span>Total GST</span>
              <span>₹1,200.00</span>
            </div>
            <div className="hc-mstudio__trow hc-mstudio__trow--grand">
              <span>Grand total</span>
              <span>₹8,200.00</span>
            </div>
          </div>
          <div className="hc-mshow__checks">
            <span>✓ Invoice arithmetic</span>
            <span>✓ GST consistency</span>
            <span>✓ Duplicate check</span>
            <span>✓ Mappings</span>
          </div>
        </div>
      )}

      {activeTab === 'deliveries' && (
        <div className="hc-mshow__body">
          <div className="hc-mshow__list">
            <div className="hc-mshow__list-row">
              <div>
                <div className="hc-mstudio__val">INV-2026-005</div>
                <div className="hc-mstudio__label">Global Distributors · Tally</div>
              </div>
              <span className="hc-pill hc-pill--warning">Reconcile</span>
            </div>
            <div className="hc-mshow__list-row">
              <div>
                <div className="hc-mstudio__val">INV-2026-002</div>
                <div className="hc-mstudio__label">Sharma Traders · Tally</div>
              </div>
              <span className="hc-pill hc-pill--success">Posted</span>
            </div>
            <div className="hc-mshow__list-row">
              <div>
                <div className="hc-mstudio__val">REC-2026-004</div>
                <div className="hc-mstudio__label">Office Mart · CSV</div>
              </div>
              <span className="hc-pill hc-pill--success">Exported</span>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'audit-logs' && (
        <div className="hc-mshow__body">
          <div className="hc-mshow__list">
            <div className="hc-mshow__list-row">
              <div>
                <div className="hc-mstudio__val">Purchase voucher posted</div>
                <div className="hc-mstudio__label">INV-2026-002 · System · 20:42</div>
              </div>
            </div>
            <div className="hc-mshow__list-row">
              <div>
                <div className="hc-mstudio__val">Document approved</div>
                <div className="hc-mstudio__label">INV-2026-003 · Rev 2 · 20:38</div>
              </div>
            </div>
            <div className="hc-mshow__list-row">
              <div>
                <div className="hc-mstudio__val">Validation completed</div>
                <div className="hc-mstudio__label">INV-2026-001 · GST flag · 20:24</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
