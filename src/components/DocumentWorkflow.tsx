import React from 'react';

interface WorkflowStep {
  number: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}

const STEPS: WorkflowStep[] = [
  {
    number: '01',
    title: 'Extract',
    description: 'Upload your documents.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6.5 3.5H14L18.5 8V19.5C18.5 20.3 17.8 21 17 21H6.5C5.7 21 5 20.3 5 19.5V5C5 4.2 5.7 3.5 6.5 3.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M13.5 3.5V8.5H18.5" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    number: '02',
    title: 'Validate',
    description: 'Review extracted data.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4.5 7L6.5 9L10 5.5M12.5 7.5H19.5M4.5 13L6.5 15L10 11.5M12.5 13.5H19.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    number: '03',
    title: 'Approve',
    description: 'Authorize the document.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 3L19 6V11.2C19 16 15.9 19.6 12 21C8.1 19.6 5 16 5 11.2V6L12 3Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M9 12L11.2 14.2L15.4 9.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    number: '04',
    title: 'Deliver',
    description: 'Post or export records.',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="4" y="5" width="16" height="14" rx="2" stroke="currentColor" strokeWidth="1.4" />
        <path d="M4 9.5H20M9.5 9.5V19" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    ),
  },
];

export const DocumentWorkflow: React.FC = () => {
  return (
    <section
      id="how-it-works"
      className="hc-workflow"
      aria-labelledby="hc-workflow-heading"
    >
      <div className="hc-workflow__header">
        <h2 id="hc-workflow-heading" className="hc-workflow__heading">
          <span>Four steps from </span>
          <span className="hc-workflow__heading-accent">
            document to ledger.
          </span>
        </h2>
        <p className="hc-workflow__desc">
          A structured workflow with human control at every critical stage.
        </p>
      </div>

      {/* Desktop landscape + 4-column horizontal labels */}
      <div className="hc-workflow__landscape" aria-hidden="true" />

      <div className="hc-workflow__steps-wrap">
        <div className="hc-workflow__steps">
          {STEPS.map((step) => (
            <div key={step.number} className="hc-step">
              <span className="hc-step__number">{step.number}</span>
              <h3 className="hc-step__title">{step.title}</h3>
              <p className="hc-step__desc">{step.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Mobile alternating vertical architectural journey */}
      <div className="hc-mflow" aria-label="Four workflow stages">
        <svg
          className="hc-mflow__path"
          viewBox="0 0 120 420"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M36,28 C36,92 84,82 84,142 C84,202 36,192 36,258 C36,322 84,312 84,392"
            stroke="#DDE5D7"
            strokeWidth="6"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M36,28 C36,92 84,82 84,142 C84,202 36,192 36,258 C36,322 84,312 84,392"
            stroke="#C7D5C1"
            strokeWidth="1.2"
            strokeDasharray="4 5"
            fill="none"
          />
        </svg>

        {STEPS.map((step, i) => (
          <div
            key={step.number}
            className={`hc-mflow__item ${
              i % 2 === 1 ? 'hc-mflow__item--right' : ''
            }`}
          >
            <div className="hc-mflow__pavilion" aria-hidden="true">
              <span className="hc-mflow__roof" />
              <span className="hc-mflow__icon">{step.icon}</span>
            </div>
            <div className="hc-mflow__text">
              <span className="hc-step__number">{step.number}</span>
              <h3 className="hc-mflow__title">{step.title}</h3>
              <p className="hc-mflow__desc">{step.description}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
