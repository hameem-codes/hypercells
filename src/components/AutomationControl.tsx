import React from 'react';

interface ControlFeature {
  title: string;
  description: string;
  icon: React.ReactNode;
}

const FEATURES: ControlFeature[] = [
  {
    title: 'Validate before delivery',
    description:
      'Resolve invoice arithmetic, GST and mapping discrepancies.',
    icon: (
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect x="6" y="6" width="24" height="24" rx="5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12.5 18.2L16.2 22L23.5 14.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: 'Human approval is required',
    description: 'Only authorized users can approve financial records.',
    icon: (
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path
          d="M18 5L28 9.2V17.4C28 24.1 23.5 28.8 18 31C12.5 28.8 8 24.1 8 17.4V9.2L18 5Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M13.5 18.2L16.5 21.2L22.5 14.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: 'Trace every decision',
    description: 'Inspect revisions, approvals and delivery outcomes.',
    icon: (
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <circle cx="18" cy="18" r="12" stroke="currentColor" strokeWidth="1.5" />
        <path d="M18 11.2V18L22.6 20.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: 'Prevent duplicate postings',
    description: 'Reconcile uncertain outcomes before retrying.',
    icon: (
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path d="M13 6.5H21.5L26.5 11.5V24.5C26.5 25.6 25.6 26.5 24.5 26.5H13C11.9 26.5 11 25.6 11 24.5V8.5C11 7.4 11.9 6.5 13 6.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M14.5 14H22.5M14.5 18H22.5M14.5 22H19.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M9 12V28C9 29.1 9.9 30 11 30H22" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
];

const VALIDATIONS = [
  'Invoice arithmetic',
  'GST consistency',
  'Duplicate invoice check',
  'Accounting mappings',
];

export const AutomationControl: React.FC = () => {
  return (
    <section
      id="developers"
      className="hc-control"
      aria-labelledby="hc-control-heading"
    >
      <div className="hc-control__backdrop" aria-hidden="true" />

      <div className="hc-control__inner">
        {/* Left Column */}
        <div className="hc-control__left">
          <h2 id="hc-control-heading" className="hc-control__heading">
            <span className="hc-control__heading-line">
              Automation that keeps
            </span>
            <span className="hc-control__heading-line hc-control__heading-accent">
              you in control.
            </span>
          </h2>
          <p className="hc-control__desc">
            Financial decisions deserve more than blind automation.
            <br />
            Every document follows a controlled approval workflow.
          </p>

          <div className="hc-control__features">
            {FEATURES.map((feat) => (
              <div key={feat.title} className="hc-control__feature">
                <div className="hc-control__feature-icon">{feat.icon}</div>
                <div className="hc-control__feature-text">
                  <h3 className="hc-control__feature-title">{feat.title}</h3>
                  <p className="hc-control__feature-desc">{feat.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Approval Request Preview */}
        <div className="hc-control__right">
          <div
            className="hc-approval-card"
            role="region"
            aria-label="Approval request preview (illustrative demonstration data)"
          >
            <div className="hc-approval-card__eyebrow">APPROVAL REQUEST</div>
            <div className="hc-approval-card__title-row">
              <span className="hc-approval-card__id">INV-2026-003</span>
              <span className="hc-pill hc-pill--warning">
                <span className="hc-status-dot hc-status-dot--amber" />
                Awaiting approval
              </span>
            </div>
            <div className="hc-approval-card__meta">
              Metro Supplies · Purchase invoice · Revision 2
            </div>

            <div className="hc-approval-totals">
              <div className="hc-approval-total">
                <span className="hc-approval-total__label">Grand total</span>
                <span className="hc-approval-total__val hc-approval-total__val--grand">
                  ₹8,200.00
                </span>
              </div>
              <div className="hc-approval-total">
                <span className="hc-approval-total__label">Taxable amount</span>
                <span className="hc-approval-total__val">₹7,000.00</span>
              </div>
              <div className="hc-approval-total">
                <span className="hc-approval-total__label">Total GST</span>
                <span className="hc-approval-total__val">₹1,200.00</span>
              </div>
            </div>

            <div className="hc-approval-section">
              <div className="hc-approval-section__title">
                Authorization details
              </div>
              <div className="hc-form-grid">
                <div className="hc-field">
                  <span className="hc-field__label">Accounting company</span>
                  <div className="hc-field__input">ABC Enterprises</div>
                </div>
                <div className="hc-field">
                  <span className="hc-field__label">Delivery destination</span>
                  <div className="hc-field__input">
                    Tally · Purchase voucher
                  </div>
                </div>
                <div className="hc-field">
                  <span className="hc-field__label">Reviewed by</span>
                  <div className="hc-field__input">Pragya Pandey</div>
                </div>
                <div className="hc-field">
                  <span className="hc-field__label">Document revision</span>
                  <div className="hc-field__input hc-field__input--icon">
                    <span>Revision 2 · Locked</span>
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 16 16"
                      fill="none"
                      aria-hidden="true"
                    >
                      <rect
                        x="3"
                        y="7"
                        width="10"
                        height="7"
                        rx="1.5"
                        stroke="currentColor"
                        strokeWidth="1.3"
                      />
                      <path
                        d="M5.2 7V5.2C5.2 3.65 6.45 2.4 8 2.4C9.55 2.4 10.8 3.65 10.8 5.2V7"
                        stroke="currentColor"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            <div className="hc-approval-section">
              <div className="hc-approval-section__title">
                Validation summary
              </div>
              <ul className="hc-validation-list">
                {VALIDATIONS.map((label) => (
                  <li key={label} className="hc-validation-item">
                    <span className="hc-validation-item__left">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 20 20"
                        fill="none"
                        aria-hidden="true"
                      >
                        <circle
                          cx="10"
                          cy="10"
                          r="7.5"
                          stroke="#286548"
                          strokeWidth="1.4"
                        />
                        <path
                          d="M6.8 10.2L9 12.4L13.5 7.8"
                          stroke="#286548"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span>{label}</span>
                    </span>
                    <span className="hc-validation-item__status">Passed</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="hc-approval-notice">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="hc-approval-notice__icon"
              >
                <path
                  d="M12 3L19 6V11.2C19 16 15.9 19.6 12 21C8.1 19.6 5 16 5 11.2V6L12 3Z"
                  stroke="#286548"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M9 12.2L11.2 14.4L15.4 9.8"
                  stroke="#286548"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <div>
                <div className="hc-approval-notice__title">
                  Approval applies only to this revision and destination.
                </div>
                <div className="hc-approval-notice__sub">
                  Delivery will be tracked separately after authorization.
                </div>
              </div>
            </div>

            <div className="hc-approval-actions">
              <button type="button" className="hc-btn hc-btn--outline">
                Return for review
              </button>
              <button
                type="button"
                className="hc-btn hc-btn--primary"
                title="Illustrative preview — does not execute real authorization"
              >
                <span>Approve document</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
