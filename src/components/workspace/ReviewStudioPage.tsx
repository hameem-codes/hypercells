import React from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';

interface ReviewStudioPageProps {
  onNavigate: (path: string) => void;
}

/**
 * Review Studio shell (Phase 1.2 empty state).
 * The hardcoded example invoice has been removed so no fictional financial
 * records are exposed in the authenticated workspace. Dynamic document review
 * and editing will be wired in Phase 1.5.
 */
export const ReviewStudioPage: React.FC<ReviewStudioPageProps> = ({
  onNavigate,
}) => {
  return (
    <WorkspaceLayout
      activeNav="documents"
      breadcrumb="Review studio"
      breadcrumbGroup="Documents"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Review studio</h1>
        </div>
        <button
          type="button"
          className="hc-rev-outline-btn"
          onClick={() => onNavigate('/workspace/documents')}
        >
          ← Back to documents
        </button>
      </div>

      <section className="hc-ws-card hc-ws-card__pad" role="status">
        <h2 className="hc-ws-card__title">No document selected</h2>
        <p className="hc-dash-desc" style={{ marginTop: 8 }}>
          Document review and editing will be connected to real uploaded revisions in Phase 1.5.
        </p>
        <div style={{ marginTop: 14 }}>
          <button
            type="button"
            className="hc-ws-primary-btn"
            onClick={() => onNavigate('/workspace/documents')}
          >
            Go to documents
          </button>
        </div>
      </section>
    </WorkspaceLayout>
  );
};
