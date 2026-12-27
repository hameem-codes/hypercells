import React from 'react';

export const FinalCTA: React.FC = () => {
  return (
    <section
      id="request-access"
      className="hc-final-cta"
      aria-labelledby="hc-final-cta-heading"
    >
      <div className="hc-final-cta__backdrop" aria-hidden="true" />

      <div className="hc-final-cta__inner">
        <h2 id="hc-final-cta-heading" className="hc-final-cta__heading">
          <span className="hc-final-cta__heading-line">Less manual work.</span>
          <span className="hc-final-cta__heading-line hc-final-cta__heading-accent">
            More financial control.
          </span>
        </h2>

        <p className="hc-final-cta__desc">
          Bring extraction, validation, approval and accounting delivery
          together in one controlled workspace.
        </p>

        <div className="hc-final-cta__action">
          <button
            type="button"
            className="hc-final-cta__btn"
            aria-label="Request access (invitation-only flow not yet connected)"
            title="Access-request onboarding flow is not yet connected in this standalone landing build"
          >
            <span>Request access</span>
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 10H16M16 10L11.5 5.5M16 10L11.5 14.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        <p className="hc-final-cta__signin">
          Already have an account?{' '}
          <a href="/sign-in" className="hc-final-cta__signin-link">
            Sign in
          </a>
        </p>
      </div>
    </section>
  );
};
