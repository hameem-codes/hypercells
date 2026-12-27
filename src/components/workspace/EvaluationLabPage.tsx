import React from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';

interface EvaluationLabPageProps {
  onNavigate: (path: string) => void;
}

export const EvaluationLabPage: React.FC<EvaluationLabPageProps> = ({
  onNavigate,
}) => {
  return (
    <WorkspaceLayout
      activeNav="evaluation"
      breadcrumb="Evaluation lab"
      breadcrumbGroup="Development"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Evaluation lab</h1>
        </div>
      </div>

      <section className="hc-ws-card hc-ws-card__pad" role="status">
        <h2 className="hc-ws-card__title">No benchmark results</h2>
        <p className="hc-dash-desc" style={{ marginTop: 8 }}>
          AI/OCR extraction evaluation is unavailable in the local prototype.
          Phase 1 uses simulated extraction only; automated prototype verification is executed via pytest and Node tests.
        </p>
      </section>

      <section className="hc-ws-card" aria-labelledby="evlab-runs-title">
        <div className="hc-ws-card__header">
          <h2 id="evlab-runs-title" className="hc-ws-card__title">
            Benchmark runs
          </h2>
        </div>
        <div className="hc-docs-empty">
          0 benchmark runs recorded.
        </div>
      </section>
    </WorkspaceLayout>
  );
};
