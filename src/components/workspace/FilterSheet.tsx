import React, { useEffect } from 'react';

interface FilterSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export const FilterSheet: React.FC<FilterSheetProps> = ({
  open,
  onClose,
  title = 'Filters',
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="hc-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div className="hc-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="hc-sheet__head">
          <span className="hc-sheet__title">{title}</span>
          <button
            type="button"
            className="hc-sheet__close"
            aria-label="Close filters"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="hc-sheet__body">{children}</div>
        <div className="hc-sheet__foot">
          <button
            type="button"
            className="hc-ws-primary-btn hc-sheet__done"
            onClick={onClose}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
