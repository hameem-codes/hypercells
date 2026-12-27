import React from 'react';

interface Capability {
  title: string;
  description: string;
  icon: React.ReactNode;
}

const CAPABILITIES: Capability[] = [
  {
    title: 'PDF documents',
    description: 'Invoices & receipts',
    icon: (
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path
          d="M10 5.5H21L26.5 11V29C26.5 30.1 25.6 31 24.5 31H10C8.9 31 8 30.1 8 29V7.5C8 6.4 8.9 5.5 10 5.5Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M20.5 5.5V11.5H26.5" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M12.5 18H22M12.5 22.5H19.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'Image files',
    description: 'JPG & PNG',
    icon: (
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect x="5" y="7" width="26" height="22" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="13" cy="14" r="2.2" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M6.5 25L13.5 18.5L19 23.5L23.5 19L29.5 25"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    title: 'GST validation',
    description: 'Indian tax workflows',
    icon: (
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path
          d="M18 5L28 9.2V17.4C28 24.1 23.5 28.8 18 31C12.5 28.8 8 24.1 8 17.4V9.2L18 5Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M13.5 18.2L16.5 21.2L22.5 14.8"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    title: 'Tally',
    description: 'Accounting delivery',
    icon: (
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path d="M8.5 10H27.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M18 10V27.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M14.5 27.5H21.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M8.5 10V12.8M27.5 10V12.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: 'CSV export',
    description: 'Structured financial data',
    icon: (
      <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect x="6" y="7.5" width="24" height="21" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M6 13.5H30M6 19.5H30M14 13.5V28.5M22 13.5V28.5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    ),
  },
];

export const SupportedCapabilities: React.FC = () => {
  return (
    <section
      id="product"
      className="hc-capabilities"
      aria-labelledby="hc-capabilities-heading"
    >
      <div className="hc-capabilities__inner">
        <h2 id="hc-capabilities-heading" className="hc-capabilities__heading">
          Built for your everyday accounting workflow.
        </h2>

        <div className="hc-capabilities__row">
          {CAPABILITIES.map((item) => (
            <div key={item.title} className="hc-capability">
              <div className="hc-capability__icon">{item.icon}</div>
              <div className="hc-capability__text">
                <div className="hc-capability__title">{item.title}</div>
                <div className="hc-capability__desc">{item.description}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
