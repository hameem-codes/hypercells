import React from 'react';

interface WorkflowStep {
  number: string;
  title: string;
  description: string;
}

const STEPS: WorkflowStep[] = [
  {
    number: '01',
    title: 'Extract',
    description: 'Upload your documents.',
  },
  {
    number: '02',
    title: 'Validate',
    description: 'Review extracted data.',
  },
  {
    number: '03',
    title: 'Approve',
    description: 'Authorize the document.',
  },
  {
    number: '04',
    title: 'Deliver',
    description: 'Post or export records.',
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
    </section>
  );
};
