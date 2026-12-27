import React from 'react';
import { Navbar } from './Navbar';
import { DocumentReviewStudio } from './DocumentReviewStudio';
import { MobileHeroPreview } from './MobileHeroPreview';

export const HeroSection: React.FC = () => {
  return (
    <section id="top" className="hc-hero" aria-label="Hypercells introduction">
      <div className="hc-hero__backdrop" aria-hidden="true" />

      <Navbar />

      <div className="hc-hero__inner">
        <h1 className="hc-hero__headline">
          <span className="hc-hero__headline-line">From invoice to ledger.</span>
          <span className="hc-hero__headline-line hc-hero__headline-line--accent">
            Under your control.
          </span>
        </h1>

        <p className="hc-hero__description">
          Extract, validate and approve financial documents before they reach
          your accounting system.
        </p>

        <div className="hc-hero__ctas">
          <a href="#workspace-preview" className="hc-cta hc-cta--primary">
            <span>Explore workspace</span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3 8H13M13 8L9 4M13 8L9 12"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>

          <button
            type="button"
            className="hc-cta hc-cta--secondary"
            aria-label="Watch demo (not yet available)"
            title="Demo video is not yet available"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M5 3.2L12.5 8L5 12.8V3.2Z"
                stroke="currentColor"
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
            </svg>
            <span>Watch demo</span>
          </button>
        </div>

        <div className="hc-hero__preview-wrap">
          <div className="hc-hero__desktop-preview">
            <DocumentReviewStudio />
          </div>
          <div className="hc-hero__mobile-preview">
            <MobileHeroPreview />
          </div>
        </div>
      </div>
    </section>
  );
};
