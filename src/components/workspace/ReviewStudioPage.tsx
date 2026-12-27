import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ConfirmDialog, DetailDrawer } from '../shared/InteractiveUI';
import { canRequestApproval } from '../../lib/approvals/helpers';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type {
  DocumentDetailResponse,
  DocumentMappingSuggestionResponse,
  RevisionHistoryItemResponse,
  SaveRevisionRequest,
  ValidationFindingResponse,
  ValidationSummaryResponse,
} from '../../lib/api/types';
import {
  canConfirmMapping,
  formatMappingStatus,
  formatMatchMethod,
} from '../../lib/mappings/helpers';
import { useAuth } from '../../lib/auth/AuthContext';
import {
  formatDocumentType,
  formatLifecycleStatus,
  formatPaiseINR,
  lifecycleStatusDot,
} from '../../lib/documents/helpers';
import {
  bpsToPercentInput,
  formatFindingAmount,
  paiseToRupeesInput,
  parsePercentToBps,
  parseQtyToScaled,
  parseRupeesToPaise,
  scaledToQtyInput,
} from '../../lib/documents/money';

interface ReviewStudioPageProps {
  onNavigate: (path: string) => void;
  documentId?: string;
}

type StudioTab = 'details' | 'line-items' | 'validation' | 'mappings';
type MobilePane = 'document' | 'data';

interface DraftLine {
  key: string;
  description: string;
  hsn_sac: string;
  quantity: string;
  unit: string;
  unit_price: string;
  discount: string;
  taxable_amount: string;
  tax_rate: string;
  cgst: string;
  sgst: string;
  igst: string;
  line_total: string;
}

interface DraftState {
  document_type: string;
  supplier_name: string;
  supplier_gstin: string;
  supplier_state: string;
  reference_number: string;
  document_date: string;
  place_of_supply: string;
  currency: string;
  taxable_amount: string;
  cgst: string;
  sgst: string;
  igst: string;
  other_charges: string;
  grand_total: string;
  line_items: DraftLine[];
}

const revIconProps = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
};

const MINI_NAV = [
  {
    id: 'dashboard',
    path: '/workspace/dashboard',
    label: 'Dashboard',
    icon: (
      <svg {...revIconProps}>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    id: 'upload',
    path: '/workspace/upload',
    label: 'Upload',
    icon: (
      <svg {...revIconProps}>
        <path d="M12 16V4" />
        <path d="m7 9 5-5 5 5" />
        <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
      </svg>
    ),
  },
  {
    id: 'documents',
    path: '/workspace/documents',
    label: 'Documents',
    icon: (
      <svg {...revIconProps}>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
        <path d="M8 13h8" />
        <path d="M8 17h5" />
      </svg>
    ),
  },
  {
    id: 'approvals',
    path: '/workspace/approvals',
    label: 'Approvals',
    icon: (
      <svg {...revIconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="m8.5 12.2 2.4 2.4 4.8-5" />
      </svg>
    ),
  },
  {
    id: 'deliveries',
    path: '/workspace/deliveries',
    label: 'Deliveries',
    icon: (
      <svg {...revIconProps}>
        <path d="M22 2 11 13" />
        <path d="m22 2-7 20-4-9-9-4 20-7z" />
      </svg>
    ),
  },
];

function detailToDraft(doc: DocumentDetailResponse): DraftState {
  const rev = doc.revision;
  return {
    document_type: doc.document_type,
    supplier_name: rev?.supplier_name ?? '',
    supplier_gstin: rev?.supplier_gstin ?? '',
    supplier_state: rev?.supplier_state ?? '',
    reference_number: rev?.reference_number ?? '',
    document_date: rev?.document_date ?? '',
    place_of_supply: rev?.place_of_supply ?? '',
    currency: rev?.currency ?? 'INR',
    taxable_amount: paiseToRupeesInput(rev?.taxable_amount_paise),
    cgst: paiseToRupeesInput(rev?.cgst_paise),
    sgst: paiseToRupeesInput(rev?.sgst_paise),
    igst: paiseToRupeesInput(rev?.igst_paise),
    other_charges: paiseToRupeesInput(rev?.other_charges_paise),
    grand_total: paiseToRupeesInput(rev?.grand_total_paise),
    line_items: (rev?.line_items ?? []).map((li) => ({
      key: li.id,
      description: li.description,
      hsn_sac: li.hsn_sac ?? '',
      quantity: scaledToQtyInput(li.quantity_scaled),
      unit: li.unit ?? '',
      unit_price: paiseToRupeesInput(li.unit_price_paise),
      discount: paiseToRupeesInput(li.discount_paise),
      taxable_amount: paiseToRupeesInput(li.taxable_amount_paise),
      tax_rate: bpsToPercentInput(li.tax_rate_bps),
      cgst: paiseToRupeesInput(li.cgst_paise),
      sgst: paiseToRupeesInput(li.sgst_paise),
      igst: paiseToRupeesInput(li.igst_paise),
      line_total: paiseToRupeesInput(li.line_total_paise),
    })),
  };
}

function buildSavePayload(
  expectedRevisionNumber: number,
  draft: DraftState
): SaveRevisionRequest {
  return {
    expected_revision_number: expectedRevisionNumber,
    document_type: draft.document_type,
    supplier_name: draft.supplier_name.trim() || null,
    supplier_gstin: draft.supplier_gstin.trim() || null,
    supplier_state: draft.supplier_state.trim() || null,
    reference_number: draft.reference_number.trim() || null,
    document_date: draft.document_date.trim() || null,
    place_of_supply: draft.place_of_supply.trim() || null,
    currency: draft.currency.trim() || 'INR',
    taxable_amount_paise: parseRupeesToPaise(draft.taxable_amount),
    cgst_paise: parseRupeesToPaise(draft.cgst),
    sgst_paise: parseRupeesToPaise(draft.sgst),
    igst_paise: parseRupeesToPaise(draft.igst),
    other_charges_paise: parseRupeesToPaise(draft.other_charges),
    grand_total_paise: parseRupeesToPaise(draft.grand_total),
    line_items: draft.line_items.map((li, idx) => ({
      line_position: idx + 1,
      description: li.description,
      hsn_sac: li.hsn_sac.trim() || null,
      quantity_scaled: parseQtyToScaled(li.quantity) ?? 0,
      unit: li.unit.trim() || null,
      unit_price_paise: parseRupeesToPaise(li.unit_price) ?? 0,
      discount_paise: parseRupeesToPaise(li.discount),
      taxable_amount_paise: parseRupeesToPaise(li.taxable_amount) ?? 0,
      tax_rate_bps: parsePercentToBps(li.tax_rate),
      cgst_paise: parseRupeesToPaise(li.cgst),
      sgst_paise: parseRupeesToPaise(li.sgst),
      igst_paise: parseRupeesToPaise(li.igst),
      line_total_paise: parseRupeesToPaise(li.line_total) ?? 0,
    })),
  };
}

export const ReviewStudioPage: React.FC<ReviewStudioPageProps> = ({
  onNavigate,
  documentId,
}) => {
  const { user, refreshSummary, handleUnauthorized } = useAuth();
  const [doc, setDoc] = useState<DocumentDetailResponse | null>(null);
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [baselineJson, setBaselineJson] = useState<string>('');
  const [validationSummary, setValidationSummary] =
    useState<ValidationSummaryResponse | null>(null);
  const [findings, setFindings] = useState<ValidationFindingResponse[]>([]);
  const [mappingSuggestion, setMappingSuggestion] =
    useState<DocumentMappingSuggestionResponse | null>(null);
  const [mappingLedgerInput, setMappingLedgerInput] = useState('');
  const [mappingBusy, setMappingBusy] = useState(false);

  const [loading, setLoading] = useState(Boolean(documentId));
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>('details');
  const [mobilePane, setMobilePane] = useState<MobilePane>('data');
  const [zoom, setZoom] = useState(100);
  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyItems, setHistoryItems] = useState<RevisionHistoryItemResponse[]>([]);
  const [requestOpen, setRequestOpen] = useState(false);
  const [requesting, setRequesting] = useState(false);

  const loadDocument = useCallback(async () => {
    if (!documentId) {
      setDoc(null);
      setDraft(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.getDocumentDetail(documentId);
      setDoc(data);
      const nextDraft = detailToDraft(data);
      setDraft(nextDraft);
      setBaselineJson(JSON.stringify(nextDraft));
      setValidationSummary(data.validation_summary);
      setFindings(data.validation_findings ?? []);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to load document.');
    } finally {
      setLoading(false);
    }
  }, [documentId, handleUnauthorized]);

  useEffect(() => {
    void loadDocument();
  }, [loadDocument]);

  useEffect(() => {
    if (!doc) {
      setMappingSuggestion(null);
      return;
    }
    let active = true;
    apiClient
      .getDocumentMappingSuggestions(doc.id)
      .then((res) => {
        if (!active) return;
        setMappingSuggestion(res);
        setMappingLedgerInput(
          res.confirmed_ledger_for_document ?? res.suggested_ledger ?? ''
        );
      })
      .catch(() => {
        if (!active) return;
        setMappingSuggestion(null);
      });
    return () => {
      active = false;
    };
  }, [doc?.id, doc?.current_revision]);

  const isDirty = useMemo(() => {
    if (!draft) return false;
    return JSON.stringify(draft) !== baselineJson;
  }, [draft, baselineJson]);

  // Warn before browser refresh/close if unsaved edits exist
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const safeNavigate = (to: string) => {
    if (isDirty && !window.confirm('You have unsaved changes. Leave without saving?')) {
      return;
    }
    onNavigate(to);
  };

  const handleSave = async (): Promise<DocumentDetailResponse | null> => {
    if (!doc || !draft || saving || !isDirty) return null;
    setSaving(true);
    setNotice(null);
    try {
      const payload = buildSavePayload(doc.current_revision, draft);
      const updated = await apiClient.saveDocumentRevision(doc.id, payload);
      setDoc(updated);
      const nextDraft = detailToDraft(updated);
      setDraft(nextDraft);
      setBaselineJson(JSON.stringify(nextDraft));
      setValidationSummary(updated.validation_summary);
      setFindings(updated.validation_findings ?? []);
      setNotice({
        tone: 'info',
        text: `Saved revision ${updated.current_revision}. Run validation to verify updated values.`,
      });
      void refreshSummary();
      return updated;
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 401) {
          handleUnauthorized();
          return null;
        }
        if (err.status === 409) {
          setNotice({
            tone: 'error',
            text: `${err.message} Your local edits were preserved.`,
          });
          return null;
        }
        setNotice({ tone: 'error', text: err.message });
      } else {
        setNotice({
          tone: 'error',
          text: err instanceof Error ? err.message : 'Unable to save revision.',
        });
      }
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleValidate = async () => {
    if (!doc || validating || saving) return;
    if (isDirty) {
      setNotice({
        tone: 'error',
        text: 'Save draft changes before running validation so the displayed revision matches.',
      });
      return;
    }
    setValidating(true);
    setNotice(null);
    try {
      const res = await apiClient.validateDocument(doc.id, doc.current_revision);
      setValidationSummary(res.validation);
      setFindings(res.findings);
      setDoc((prev) =>
        prev ? { ...prev, lifecycle_status: res.lifecycle_status } : prev
      );
      setActiveTab('validation');
      void refreshSummary();
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 401) {
          handleUnauthorized();
          return;
        }
        setNotice({ tone: 'error', text: err.message });
      } else {
        setNotice({ tone: 'error', text: 'Unable to run validation.' });
      }
    } finally {
      setValidating(false);
    }
  };

  const handleOpenHistory = async () => {
    if (!doc) return;
    setHistoryOpen(true);
    try {
      const items = await apiClient.getDocumentRevisions(doc.id);
      setHistoryItems(items);
    } catch {
      setHistoryItems([]);
    }
  };

  const updateLine = (key: string, patch: Partial<DraftLine>) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            line_items: prev.line_items.map((li) =>
              li.key === key ? { ...li, ...patch } : li
            ),
          }
        : prev
    );
  };

  const addLine = () => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            line_items: [
              ...prev.line_items,
              {
                key: `new-${Date.now()}-${Math.random()}`,
                description: '',
                hsn_sac: '',
                quantity: '1',
                unit: '',
                unit_price: '',
                discount: '',
                taxable_amount: '',
                tax_rate: '',
                cgst: '',
                sgst: '',
                igst: '',
                line_total: '',
              },
            ],
          }
        : prev
    );
  };

  const removeLine = (key: string) => {
    setDraft((prev) =>
      prev
        ? { ...prev, line_items: prev.line_items.filter((li) => li.key !== key) }
        : prev
    );
  };

  const blockingCount = validationSummary?.blocking_error_count ?? 0;
  const warningCount = validationSummary?.warning_count ?? 0;
  const approvalEligible = doc
    ? canRequestApproval({
        lifecycleStatus: doc.lifecycle_status,
        isDirty,
        blockingErrorCount: blockingCount,
        hasValidationRun: Boolean(validationSummary?.run_id),
      })
    : false;

  const handleRequestApproval = async () => {
    if (!doc || !approvalEligible || requesting) return;
    setRequesting(true);
    setNotice(null);
    try {
      await apiClient.requestApproval(doc.id, {
        expected_revision_number: doc.current_revision,
        destination: 'csv',
        expected_validation_run_id: validationSummary?.run_id ?? null,
      });
      setRequestOpen(false);
      setDoc((prev) =>
        prev ? { ...prev, lifecycle_status: 'awaiting_approval' } : prev
      );
      setNotice({
        tone: 'info',
        text: `Approval requested for revision ${doc.current_revision} (CSV export). View it in Approvals.`,
      });
      void refreshSummary();
    } catch (err) {
      setRequestOpen(false);
      if (err instanceof ApiClientError) {
        if (err.status === 401) {
          handleUnauthorized();
          return;
        }
        setNotice({ tone: 'error', text: err.message });
      } else {
        setNotice({ tone: 'error', text: 'Unable to request approval.' });
      }
    } finally {
      setRequesting(false);
    }
  };
  const hasFieldError = (field: string) =>
    findings.some((f) => f.blocking && f.related_field === field);

  const initials = (user?.name ?? 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const contentUrl = doc ? apiClient.getDocumentContentUrl(doc.id) : '';
  const isPdf = doc?.mime_type === 'application/pdf';

  return (
    <div className="hc-rev">
      {/* Collapsed Icon-Only Sidebar (Desktop) */}
      <aside className="hc-rev-sidebar" aria-label="Workspace navigation">
        <a
          href="/"
          className="hc-rev-sidebar__logo"
          aria-label="hypercells. home"
          onClick={(e) => {
            e.preventDefault();
            safeNavigate('/');
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2.2" y="2.2" width="8.2" height="8.2" rx="1.8" stroke="#E4ECE8" strokeWidth="1.6" />
            <rect x="13.6" y="2.2" width="8.2" height="8.2" rx="1.8" stroke="#E4ECE8" strokeWidth="1.6" />
            <rect x="2.2" y="13.6" width="8.2" height="8.2" rx="1.8" fill="#A8CDB9" stroke="#E4ECE8" strokeWidth="1.6" />
            <rect x="13.6" y="13.6" width="8.2" height="8.2" rx="1.8" stroke="#E4ECE8" strokeWidth="1.6" />
          </svg>
        </a>

        <div className="hc-rev-sidebar__nav">
          {MINI_NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`hc-rev-sidebar__btn ${
                item.id === 'documents' ? 'hc-rev-sidebar__btn--active' : ''
              }`}
              title={item.label}
              aria-label={item.label}
              onClick={() => safeNavigate(item.path)}
            >
              {item.icon}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="hc-rev-sidebar__avatar"
          title={user?.name ?? 'Account'}
          onClick={() => safeNavigate('/workspace/account')}
        >
          {initials}
        </button>
      </aside>

      {/* Main Studio Shell */}
      <div className="hc-rev-main">
        <header className="hc-rev-topbar">
          <div className="hc-ws-breadcrumb">
            <button
              type="button"
              className="hc-rev-mobile-back"
              aria-label="Back to documents"
              onClick={() => safeNavigate('/workspace/documents')}
            >
              ←
            </button>
            <span className="hc-ws-breadcrumb__muted">Documents</span>
            <span className="hc-ws-breadcrumb__sep">/</span>
            <span className="hc-ws-breadcrumb__current">
              {doc ? doc.document_ref : 'Review studio'}
            </span>
          </div>
          <div className="hc-ws-connection" title="Local prototype (simulated extraction)">
            <span className="hc-ws-dot hc-ws-dot--neutral" />
            <span className="hc-ws-connection__text">Simulated extraction mode</span>
          </div>
        </header>

        {!documentId || loading || error || !doc || !draft ? (
          <div className="hc-ws-content">
            <div className="hc-ws-card hc-ws-card__pad" role="status">
              <h1 className="hc-ws-card__title">
                {loading
                  ? 'Loading document…'
                  : error
                  ? 'Document unavailable'
                  : 'No document selected'}
              </h1>
              <p className="hc-dash-desc" style={{ marginTop: 8 }}>
                {error ?? 'Select a document from the Documents list to review.'}
              </p>
              <div style={{ marginTop: 14 }}>
                <button
                  type="button"
                  className="hc-ws-primary-btn"
                  onClick={() => onNavigate('/workspace/documents')}
                >
                  Back to documents
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Document Header */}
            <div className="hc-rev-header">
              <div>
                <button
                  type="button"
                  className="hc-rev-back"
                  onClick={() => safeNavigate('/workspace/documents')}
                >
                  ← Back to documents
                </button>
                <div className="hc-rev-title-row">
                  <h1 className="hc-rev-doc-id">{doc.document_ref}</h1>
                  <span className="hc-ws-status">
                    <span
                      className={`hc-ws-dot hc-ws-dot--${lifecycleStatusDot(
                        doc.lifecycle_status
                      )}`}
                    />
                    <span>{formatLifecycleStatus(doc.lifecycle_status)}</span>
                  </span>
                </div>
                <div className="hc-rev-meta">
                  {doc.revision?.supplier_name ?? 'Unknown supplier'} ·{' '}
                  {formatDocumentType(doc.document_type)} · Revision {doc.current_revision} (
                  {doc.revision?.extraction_source ?? 'none'})
                </div>
              </div>

              <div className="hc-rev-header-controls">
                <button
                  type="button"
                  className="hc-rev-outline-btn"
                  onClick={() => void handleOpenHistory()}
                >
                  View history
                </button>
              </div>
            </div>

            {/* Mobile/Tablet Segmented Switch */}
            <div className="hc-rev-pane-switch" role="tablist" aria-label="Review studio view">
              <button
                type="button"
                role="tab"
                aria-selected={mobilePane === 'document'}
                className={`hc-rev-pane-btn ${
                  mobilePane === 'document' ? 'hc-rev-pane-btn--active' : ''
                }`}
                onClick={() => setMobilePane('document')}
              >
                Original document
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobilePane === 'data'}
                className={`hc-rev-pane-btn ${
                  mobilePane === 'data' ? 'hc-rev-pane-btn--active' : ''
                }`}
                onClick={() => setMobilePane('data')}
              >
                Extracted data
              </button>
            </div>

            {/* Split Panels */}
            <div className="hc-rev-split">
              {/* Left Panel: Original Document Preview */}
              <section
                className={`hc-rev-viewer ${
                  mobilePane !== 'document' ? 'hc-rev-pane--hidden-mobile' : ''
                }`}
                aria-label="Original document viewer"
              >
                <div className="hc-rev-panel-head">
                  <span className="hc-rev-panel-title">Original document</span>
                  {!isPdf && (
                    <div className="hc-rev-zoom">
                      <button
                        type="button"
                        aria-label="Zoom out"
                        onClick={() => setZoom((z) => Math.max(50, z - 10))}
                      >
                        −
                      </button>
                      <span>{zoom}%</span>
                      <button
                        type="button"
                        aria-label="Zoom in"
                        onClick={() => setZoom((z) => Math.min(200, z + 10))}
                      >
                        +
                      </button>
                    </div>
                  )}
                  <a
                    href={contentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hc-rev-fit-btn"
                  >
                    Open original ↗
                  </a>
                </div>

                <div className="hc-rev-viewer-canvas">
                  {isPdf ? (
                    <iframe
                      title={`Preview of ${doc.original_filename}`}
                      src={contentUrl}
                      style={{
                        width: '100%',
                        minHeight: '640px',
                        height: '100%',
                        border: '1px solid #dde1dd',
                        borderRadius: 6,
                        backgroundColor: '#ffffff',
                      }}
                    />
                  ) : (
                    <img
                      src={contentUrl}
                      alt={doc.original_filename}
                      style={{
                        maxWidth: '100%',
                        transform: `scale(${zoom / 100})`,
                        transformOrigin: 'top center',
                        border: '1px solid #dde1dd',
                        borderRadius: 6,
                        backgroundColor: '#ffffff',
                      }}
                    />
                  )}
                </div>
              </section>

              {/* Right Panel: Extracted Data Editor */}
              <section
                className={`hc-rev-editor ${
                  mobilePane !== 'data' ? 'hc-rev-pane--hidden-mobile' : ''
                }`}
                aria-label="Extracted data editor"
              >
                <div className="hc-rev-panel-head">
                  <span className="hc-rev-panel-title">Financial data</span>
                  <span className="hc-rev-saved">
                    {isDirty ? 'Unsaved changes' : `Rev ${doc.current_revision} saved`}
                  </span>
                </div>

                <div className="hc-rev-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'details'}
                    className={`hc-rev-tab ${activeTab === 'details' ? 'hc-rev-tab--active' : ''}`}
                    onClick={() => setActiveTab('details')}
                  >
                    Details
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'line-items'}
                    className={`hc-rev-tab ${activeTab === 'line-items' ? 'hc-rev-tab--active' : ''}`}
                    onClick={() => setActiveTab('line-items')}
                  >
                    Line items ({draft.line_items.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'validation'}
                    className={`hc-rev-tab ${activeTab === 'validation' ? 'hc-rev-tab--active' : ''}`}
                    onClick={() => setActiveTab('validation')}
                  >
                    Validation ({blockingCount + warningCount})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'mappings'}
                    className={`hc-rev-tab ${activeTab === 'mappings' ? 'hc-rev-tab--active' : ''}`}
                    onClick={() => setActiveTab('mappings')}
                  >
                    Mappings
                  </button>
                </div>

                <div className="hc-rev-editor-body">
                  {notice && (
                    <div
                      className={
                        notice.tone === 'error'
                          ? 'hc-upload-error-banner'
                          : 'hc-upload-info-banner'
                      }
                      role={notice.tone === 'error' ? 'alert' : 'status'}
                    >
                      {notice.text}
                    </div>
                  )}

                  {activeTab === 'details' && (
                    <>
                      {doc.extraction_outcome === 'manual_entry_required' && (
                        <div className="hc-rev-warning">
                          <div>
                            <div className="hc-rev-warning__title">Manual entry required</div>
                            <div className="hc-rev-warning__sub">
                              Classify the document and enter its financial values before validating.
                            </div>
                          </div>
                        </div>
                      )}

                      {blockingCount > 0 && (
                        <div className="hc-rev-warning">
                          <div>
                            <div className="hc-rev-warning__title">
                              {blockingCount} blocking {blockingCount === 1 ? 'issue' : 'issues'} require attention
                            </div>
                            <div className="hc-rev-warning__sub">
                              Resolve errors and save a new revision before revalidating.
                            </div>
                          </div>
                          <button
                            type="button"
                            className="hc-ws-action-link"
                            onClick={() => setActiveTab('validation')}
                          >
                            Review issues →
                          </button>
                        </div>
                      )}

                      <div className="hc-rev-section-title">Supplier &amp; document</div>
                      <div className="hc-rev-form-grid">
                        <label className="hc-rev-field">
                          <span>Document type</span>
                          <select
                            className="hc-rev-input"
                            value={draft.document_type}
                            onChange={(e) =>
                              setDraft({ ...draft, document_type: e.target.value })
                            }
                          >
                            <option value="invoice">Purchase invoice</option>
                            <option value="receipt">Expense receipt</option>
                            <option value="unknown">Unknown</option>
                          </select>
                        </label>
                        <label className="hc-rev-field">
                          <span>Supplier name</span>
                          <input
                            className={`hc-rev-input ${
                              hasFieldError('supplier_name') ? 'hc-rev-input--warn' : ''
                            }`}
                            value={draft.supplier_name}
                            onChange={(e) =>
                              setDraft({ ...draft, supplier_name: e.target.value })
                            }
                          />
                        </label>
                        <label className="hc-rev-field">
                          <span>Supplier GSTIN</span>
                          <input
                            className={`hc-rev-input ${
                              hasFieldError('supplier_gstin') ? 'hc-rev-input--warn' : ''
                            }`}
                            value={draft.supplier_gstin}
                            onChange={(e) =>
                              setDraft({ ...draft, supplier_gstin: e.target.value })
                            }
                          />
                        </label>
                        <label className="hc-rev-field">
                          <span>Reference number</span>
                          <input
                            className={`hc-rev-input ${
                              hasFieldError('reference_number') ? 'hc-rev-input--warn' : ''
                            }`}
                            value={draft.reference_number}
                            onChange={(e) =>
                              setDraft({ ...draft, reference_number: e.target.value })
                            }
                          />
                        </label>
                        <label className="hc-rev-field">
                          <span>Document date (YYYY-MM-DD)</span>
                          <input
                            type="date"
                            className={`hc-rev-input ${
                              hasFieldError('document_date') ? 'hc-rev-input--warn' : ''
                            }`}
                            value={draft.document_date}
                            onChange={(e) =>
                              setDraft({ ...draft, document_date: e.target.value })
                            }
                          />
                        </label>
                        <label className="hc-rev-field">
                          <span>Place of supply</span>
                          <input
                            className="hc-rev-input"
                            value={draft.place_of_supply}
                            onChange={(e) =>
                              setDraft({ ...draft, place_of_supply: e.target.value })
                            }
                          />
                        </label>
                      </div>

                      <div className="hc-rev-section-title">Financial summary (INR)</div>
                      <div className="hc-rev-form-grid">
                        <label className="hc-rev-field">
                          <span>Taxable amount</span>
                          <input
                            className={`hc-rev-input ${
                              hasFieldError('taxable_amount_paise') ? 'hc-rev-input--warn' : ''
                            }`}
                            placeholder="Unstated"
                            value={draft.taxable_amount}
                            onChange={(e) =>
                              setDraft({ ...draft, taxable_amount: e.target.value })
                            }
                          />
                        </label>
                        <label className="hc-rev-field">
                          <span>CGST</span>
                          <input
                            className={`hc-rev-input ${
                              hasFieldError('cgst_paise') ? 'hc-rev-input--warn' : ''
                            }`}
                            placeholder="Unstated"
                            value={draft.cgst}
                            onChange={(e) => setDraft({ ...draft, cgst: e.target.value })}
                          />
                        </label>
                        <label className="hc-rev-field">
                          <span>SGST</span>
                          <input
                            className={`hc-rev-input ${
                              hasFieldError('sgst_paise') ? 'hc-rev-input--warn' : ''
                            }`}
                            placeholder="Unstated"
                            value={draft.sgst}
                            onChange={(e) => setDraft({ ...draft, sgst: e.target.value })}
                          />
                        </label>
                        <label className="hc-rev-field">
                          <span>IGST</span>
                          <input
                            className={`hc-rev-input ${
                              hasFieldError('igst_paise') ? 'hc-rev-input--warn' : ''
                            }`}
                            placeholder="Unstated"
                            value={draft.igst}
                            onChange={(e) => setDraft({ ...draft, igst: e.target.value })}
                          />
                        </label>
                        <label className="hc-rev-field">
                          <span>Other charges</span>
                          <input
                            className="hc-rev-input"
                            placeholder="0.00"
                            value={draft.other_charges}
                            onChange={(e) =>
                              setDraft({ ...draft, other_charges: e.target.value })
                            }
                          />
                        </label>
                        <label className="hc-rev-field">
                          <span>Grand total</span>
                          <input
                            className={`hc-rev-input ${
                              hasFieldError('grand_total_paise') ? 'hc-rev-input--warn' : ''
                            }`}
                            placeholder="Unstated"
                            value={draft.grand_total}
                            onChange={(e) =>
                              setDraft({ ...draft, grand_total: e.target.value })
                            }
                          />
                        </label>
                      </div>
                    </>
                  )}

                  {activeTab === 'line-items' && (
                    <div className="hc-ws-card">
                      <div className="hc-ws-card__header">
                        <span className="hc-ws-card__title">Line items</span>
                        <button
                          type="button"
                          className="hc-ws-action-link"
                          onClick={addLine}
                        >
                          + Add line
                        </button>
                      </div>
                      <div className="hc-table-wrap">
                        <table className="hc-ws-table">
                          <thead>
                            <tr>
                              <th>Description</th>
                              <th>Qty</th>
                              <th>Rate</th>
                              <th>Tax %</th>
                              <th>Total</th>
                              <th aria-label="Remove" />
                            </tr>
                          </thead>
                          <tbody>
                            {draft.line_items.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="hc-docs-empty">
                                  No line items. Click &ldquo;+ Add line&rdquo; to enter one.
                                </td>
                              </tr>
                            ) : (
                              draft.line_items.map((li) => (
                                <tr key={li.key}>
                                  <td>
                                    <input
                                      className="hc-rev-input"
                                      value={li.description}
                                      onChange={(e) =>
                                        updateLine(li.key, { description: e.target.value })
                                      }
                                    />
                                  </td>
                                  <td>
                                    <input
                                      className="hc-rev-input"
                                      style={{ width: 64 }}
                                      value={li.quantity}
                                      onChange={(e) =>
                                        updateLine(li.key, { quantity: e.target.value })
                                      }
                                    />
                                  </td>
                                  <td>
                                    <input
                                      className="hc-rev-input"
                                      style={{ width: 84 }}
                                      value={li.unit_price}
                                      onChange={(e) =>
                                        updateLine(li.key, { unit_price: e.target.value })
                                      }
                                    />
                                  </td>
                                  <td>
                                    <input
                                      className="hc-rev-input"
                                      style={{ width: 62 }}
                                      value={li.tax_rate}
                                      onChange={(e) =>
                                        updateLine(li.key, { tax_rate: e.target.value })
                                      }
                                    />
                                  </td>
                                  <td>
                                    <input
                                      className="hc-rev-input"
                                      style={{ width: 92 }}
                                      value={li.line_total}
                                      onChange={(e) =>
                                        updateLine(li.key, { line_total: e.target.value })
                                      }
                                    />
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      className="hc-upload-remove-btn"
                                      aria-label="Remove line item"
                                      onClick={() => removeLine(li.key)}
                                    >
                                      ×
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {activeTab === 'validation' && (
                    <div className="hc-rev-issues">
                      <div className="hc-upload-info-banner">
                        Status: <strong>{validationSummary?.outcome ?? 'not_validated'}</strong>
                        {' · '}Blocking errors: {blockingCount}
                        {' · '}Warnings: {warningCount}
                        {validationSummary?.ruleset_version
                          ? ` · Ruleset v${validationSummary.ruleset_version}`
                          : ''}
                      </div>

                      {validationSummary?.outcome === 'not_validated' ? (
                        <div className="hc-docs-empty">
                          This revision has not been validated yet. Click &ldquo;Run validation&rdquo;.
                        </div>
                      ) : findings.length === 0 ? (
                        <div className="hc-rev-check-ok">
                          <span className="hc-ws-dot hc-ws-dot--green" />
                          <span>All deterministic checks passed with no warnings.</span>
                        </div>
                      ) : (
                        findings.map((f, idx) => (
                          <div key={`${f.code}-${idx}`} className="hc-rev-warning">
                            <div>
                              <div className="hc-rev-warning__title">
                                {f.code} ({f.blocking ? 'blocking' : 'warning'})
                              </div>
                              <div className="hc-rev-warning__sub">{f.message}</div>
                              {(f.expected_value || f.actual_value || f.difference_value) && (
                                <div className="hc-rev-warning__sub" style={{ marginTop: 4 }}>
                                  Expected: {formatFindingAmount(f.expected_value, f.related_field)}
                                  {' · '}Actual: {formatFindingAmount(f.actual_value, f.related_field)}
                                  {' · '}Difference: {formatFindingAmount(f.difference_value, f.related_field)}
                                </div>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {activeTab === 'mappings' && (
                    <div className="hc-rev-issues">
                      <div className="hc-upload-info-banner">
                        Supplier:{' '}
                        <strong>
                          {mappingSuggestion?.supplier_name ??
                            doc.revision?.supplier_name ??
                            'Unknown supplier'}
                        </strong>
                        {mappingSuggestion?.supplier_gstin
                          ? ` · GSTIN: ${mappingSuggestion.supplier_gstin}`
                          : ''}
                        {mappingSuggestion?.is_synthetic_gstin
                          ? ' (synthetic demo GSTIN)'
                          : ''}
                      </div>

                      {!mappingSuggestion ? (
                        <div className="hc-docs-empty">
                          Loading vendor mapping suggestion…
                        </div>
                      ) : (
                        <>
                          <div className="hc-rev-warning">
                            <div>
                              <div className="hc-rev-warning__title">
                                {formatMappingStatus(mappingSuggestion.mapping_status)}
                              </div>
                              <div className="hc-rev-warning__sub">
                                {mappingSuggestion.match_label} ·{' '}
                                {formatMatchMethod(mappingSuggestion.match_method)}
                                {mappingSuggestion.usage_count > 0
                                  ? ` · Used ${mappingSuggestion.usage_count} time(s)`
                                  : ''}
                              </div>
                            </div>
                          </div>

                          <label className="hc-rev-field" style={{ marginTop: 10 }}>
                            <span>Target accounting ledger (local label, not Tally-verified)</span>
                            <input
                              className="hc-rev-input"
                              placeholder="e.g. Safety Supplies Purchases"
                              value={mappingLedgerInput}
                              onChange={(e) => setMappingLedgerInput(e.target.value)}
                            />
                          </label>

                          <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                            <button
                              type="button"
                              className="hc-ws-primary-btn"
                              disabled={
                                mappingBusy ||
                                !canConfirmMapping({
                                  mappingStatus: mappingSuggestion.mapping_status,
                                  ledgerInput: mappingLedgerInput,
                                  isDirty,
                                })
                              }
                              onClick={async () => {
                                if (!doc) return;
                                setMappingBusy(true);
                                setNotice(null);
                                try {
                                  const res = await apiClient.confirmDocumentMapping(doc.id, {
                                    expected_revision_number: doc.current_revision,
                                    mapping_type: 'vendor',
                                    target_ledger: mappingLedgerInput.trim(),
                                    existing_mapping_id: mappingSuggestion.existing_mapping_id,
                                  });
                                  setMappingSuggestion(res.suggestion);
                                  setMappingLedgerInput(
                                    res.suggestion.confirmed_ledger_for_document ??
                                      res.mapping.target_name
                                  );
                                  setNotice({
                                    tone: 'info',
                                    text: `Vendor mapping confirmed: "${res.mapping.target_name}" (usage count: ${res.mapping.usage_count}).`,
                                  });
                                  void refreshSummary();
                                } catch (err) {
                                  if (err instanceof ApiClientError && err.status === 401) {
                                    handleUnauthorized();
                                    return;
                                  }
                                  setNotice({
                                    tone: 'error',
                                    text:
                                      err instanceof Error
                                        ? err.message
                                        : 'Unable to confirm mapping.',
                                  });
                                } finally {
                                  setMappingBusy(false);
                                }
                              }}
                            >
                              {mappingBusy
                                ? 'Confirming…'
                                : mappingSuggestion.mapping_status === 'confirmed_for_document'
                                ? 'Update confirmed mapping'
                                : 'Confirm mapping'}
                            </button>
                            <button
                              type="button"
                              className="hc-rev-outline-btn"
                              onClick={() => safeNavigate('/workspace/mappings')}
                            >
                              Manage mappings ↗
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* Bottom Action Bar */}
            <footer className="hc-rev-footer">
              <div className="hc-rev-footer__info">
                <div className="hc-rev-footer__issues">
                  <span
                    className={`hc-ws-dot hc-ws-dot--${
                      blockingCount > 0
                        ? 'red'
                        : warningCount > 0
                        ? 'amber'
                        : doc.lifecycle_status === 'validated'
                        ? 'green'
                        : 'neutral'
                    }`}
                  />
                  <span>
                    {isDirty
                      ? 'Unsaved edits'
                      : blockingCount > 0
                      ? `${blockingCount} blocking ${blockingCount === 1 ? 'issue' : 'issues'}`
                      : warningCount > 0
                      ? `${warningCount} warning${warningCount === 1 ? '' : 's'}`
                      : formatLifecycleStatus(doc.lifecycle_status)}
                  </span>
                </div>
                <div className="hc-rev-footer__sub">
                  Rev {doc.current_revision} · Approvals enabled in Phase 1.6
                </div>
              </div>

              <div className="hc-rev-footer__actions">
                {isDirty && (
                  <button
                    type="button"
                    className="hc-rev-outline-btn"
                    onClick={() => {
                      if (doc) setDraft(detailToDraft(doc));
                      setNotice(null);
                    }}
                  >
                    Discard
                  </button>
                )}
                <button
                  type="button"
                  className="hc-rev-outline-btn"
                  disabled={!isDirty || saving}
                  onClick={() => void handleSave()}
                >
                  {saving ? 'Saving…' : 'Save draft'}
                </button>
                <button
                  type="button"
                  className="hc-rev-outline-btn"
                  disabled={validating || saving}
                  onClick={() => void handleValidate()}
                >
                  {validating ? 'Validating…' : 'Run validation'}
                </button>
                <button
                  type="button"
                  className="hc-ws-primary-btn"
                  disabled={!approvalEligible || requesting || saving || validating}
                  title={
                    approvalEligible
                      ? 'Request approval for CSV export'
                      : 'Save changes and pass validation before requesting approval'
                  }
                  onClick={() => setRequestOpen(true)}
                >
                  {requesting ? 'Requesting…' : 'Request approval →'}
                </button>
              </div>
            </footer>
          </>
        )}
      </div>

      <DetailDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Revision history"
        subtitle={doc ? doc.document_ref : undefined}
        footer={
          <button
            type="button"
            className="hc-rev-outline-btn"
            onClick={() => setHistoryOpen(false)}
          >
            Close
          </button>
        }
      >
        {historyItems.length === 0 ? (
          <div className="hc-docs-empty">No revision history loaded.</div>
        ) : (
          historyItems.map((rev) => (
            <div key={rev.id} className="hc-dkv">
              <div className="hc-dkv__k">
                Revision {rev.revision_number} · {rev.extraction_source}
              </div>
              <div className="hc-dkv__v">
                {formatPaiseINR(rev.grand_total_paise)} · {rev.validation_outcome}
                {rev.blocking_error_count > 0 ? ` (${rev.blocking_error_count} errors)` : ''}
              </div>
              <div className="hc-rev-meta" style={{ marginTop: 2 }}>
                {rev.created_by_name ?? 'System'} · {new Date(rev.created_at).toLocaleString('en-IN')}
              </div>
            </div>
          ))
        )}
      </DetailDrawer>

      <ConfirmDialog
        open={requestOpen && Boolean(doc)}
        title={`Request approval for ${doc?.document_ref ?? ''}?`}
        description={`Revision ${doc?.current_revision ?? ''} (${formatPaiseINR(
          doc?.revision?.grand_total_paise
        )}) will be submitted for CSV export authorization.${
          warningCount > 0
            ? ` ${warningCount} non-blocking warning(s) must be acknowledged during approval.`
            : ''
        }`}
        confirmLabel={requesting ? 'Submitting…' : 'Submit request'}
        onCancel={() => setRequestOpen(false)}
        onConfirm={() => void handleRequestApproval()}
      />
    </div>
  );
};
