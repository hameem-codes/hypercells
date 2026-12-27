import React, { useRef, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { PipelineStepper } from '../shared/InteractiveUI';
import { ApiClientError, apiClient } from '../../lib/api/client';
import type { UploadFileOutcomeResponse } from '../../lib/api/types';
import { useAuth } from '../../lib/auth/AuthContext';
import {
  DEFAULT_MAX_FILES_PER_BATCH,
  DEFAULT_MAX_FILE_BYTES,
  formatLifecycleStatus,
  validateClientUploadFile,
} from '../../lib/documents/helpers';

interface UploadDocumentsPageProps {
  onNavigate: (path: string) => void;
}

interface SelectedFile {
  id: string;
  file: File;
  name: string;
  typeLabel: string;
  sizeBytes: number;
  valid: boolean;
  error?: string;
  uploadOutcome?: UploadFileOutcomeResponse;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getExtLabel(name: string): string {
  const ext = name.split('.').pop()?.toUpperCase();
  return ext || 'FILE';
}

export const UploadDocumentsPage: React.FC<UploadDocumentsPageProps> = ({
  onNavigate,
}) => {
  const { company, refreshSummary, handleUnauthorized } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<SelectedFile[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [batchSummary, setBatchSummary] = useState<{
    accepted: number;
    duplicates: number;
    rejected: number;
    failed: number;
  } | null>(null);

  const addFiles = (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0 || uploading) return;
    setSubmitError(null);
    setBatchSummary(null);

    const next: SelectedFile[] = [];
    Array.from(incoming).forEach((file) => {
      const check = validateClientUploadFile(file, DEFAULT_MAX_FILE_BYTES);
      next.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        file,
        name: file.name,
        typeLabel: getExtLabel(file.name),
        sizeBytes: file.size,
        valid: check.valid,
        error: check.error,
      });
    });

    if (next.length > 0) {
      setFiles((prev) => [...prev, ...next]);
    }
  };

  const removeFile = (id: string) => {
    if (uploading) return;
    setFiles((prev) => prev.filter((f) => f.id !== id));
    setSubmitError(null);
  };

  const clearAll = () => {
    if (uploading) return;
    setFiles([]);
    setSubmitError(null);
    setBatchSummary(null);
  };

  const validFiles = files.filter((f) => f.valid && !f.uploadOutcome);
  const totalBytes = files.reduce((acc, f) => acc + f.sizeBytes, 0);

  const handleProcess = async () => {
    if (uploading || validFiles.length === 0) return;
    if (validFiles.length > DEFAULT_MAX_FILES_PER_BATCH) {
      setSubmitError(
        `A maximum of ${DEFAULT_MAX_FILES_PER_BATCH} files can be uploaded in a single batch.`
      );
      return;
    }

    setUploading(true);
    setSubmitError(null);

    try {
      const batch = await apiClient.uploadDocuments(validFiles.map((f) => f.file));
      setBatchSummary(batch.summary);
      setFiles((prev) => {
        let outcomeIdx = 0;
        return prev.map((item) => {
          if (!item.valid || item.uploadOutcome) return item;
          const matched = batch.items[outcomeIdx];
          outcomeIdx += 1;
          return matched ? { ...item, uploadOutcome: matched } : item;
        });
      });
      void refreshSummary();
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 401) {
          handleUnauthorized();
          return;
        }
        setSubmitError(err.message);
      } else {
        setSubmitError('Unable to upload files right now.');
      }
    } finally {
      setUploading(false);
    }
  };

  const anyAccepted = (batchSummary?.accepted ?? 0) > 0;
  const anyProcessed = batchSummary !== null;

  return (
    <WorkspaceLayout
      activeNav="upload"
      breadcrumb="Upload documents"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Upload documents</h1>
        </div>
        {anyProcessed && (
          <button
            type="button"
            className="hc-rev-outline-btn"
            onClick={() => onNavigate('/workspace/documents')}
          >
            View documents →
          </button>
        )}
      </div>

      {/* Accounting Company Container */}
      <section className="hc-upload-company" aria-label="Accounting company">
        <div>
          <div className="hc-upload-company__label">Company</div>
          <div className="hc-upload-company__name">{company?.name ?? 'Workspace'}</div>
        </div>
        <span className="hc-appr-count hc-hide-mobile">
          PDF, JPG, JPEG, PNG · Max 20 MB/file · Up to 10 files/batch
        </span>
      </section>

      {/* Drag and Drop Zone */}
      <div
        className={`hc-dropzone ${dragActive ? 'hc-dropzone--active' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png"
          className="hc-sr-only"
          aria-label="Upload PDF, JPG, JPEG or PNG documents"
          disabled={uploading}
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="hc-dropzone__icon" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 16V4M12 4L7.5 8.5M12 4L16.5 8.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M4 16V18.5C4 19.6 4.9 20.5 6 20.5H18C19.1 20.5 20 19.6 20 18.5V16"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
        <div className="hc-dropzone__title">
          Drag and drop your documents here
        </div>
        <div className="hc-dropzone__sub">
          PDF, JPG, JPEG or PNG · Single or multiple files
        </div>
        <button
          type="button"
          className="hc-upload-browse-btn"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          Browse files
        </button>
      </div>

      {/* Selected Files */}
      <section aria-label="Selected files">
        <div className="hc-upload-files-head">
          <div className="hc-upload-files-head__left">
            <h2 className="hc-ws-card__title">Selected files</h2>
            <span className="hc-upload-files-summary">
              {files.length} {files.length === 1 ? 'file' : 'files'} ·{' '}
              {formatBytes(totalBytes)}
            </span>
          </div>
          {files.length > 0 && !uploading && (
            <button
              type="button"
              className="hc-upload-clear-btn"
              onClick={clearAll}
            >
              Clear all
            </button>
          )}
        </div>

        <div className="hc-ws-card">
          {files.length === 0 ? (
            <div className="hc-upload-empty">
              <div className="hc-upload-empty__title">No files selected</div>
            </div>
          ) : (
            <ul className="hc-upload-list">
              {files.map((item) => {
                const res = item.uploadOutcome;
                const dotClass = res
                  ? res.outcome === 'accepted'
                    ? 'hc-ws-dot--green'
                    : res.outcome === 'duplicate'
                    ? 'hc-ws-dot--amber'
                    : 'hc-ws-dot--red'
                  : item.valid
                  ? 'hc-ws-dot--green'
                  : 'hc-ws-dot--red';
                const statusText = res
                  ? res.outcome === 'accepted'
                    ? `${formatLifecycleStatus(res.status ?? 'needs_review')}${
                        res.extraction_outcome === 'manual_entry_required'
                          ? ' (manual entry)'
                          : ''
                      }`
                    : res.outcome === 'duplicate'
                    ? `Duplicate (${res.document_reference ?? 'existing'})`
                    : res.outcome === 'rejected'
                    ? 'Rejected'
                    : 'Failed'
                  : item.valid
                  ? 'Ready'
                  : 'Invalid';

                return (
                  <li key={item.id} className="hc-upload-row">
                    <span className="hc-upload-row__icon" aria-hidden="true">
                      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                        <path
                          d="M5.5 2.5H11.5L15.5 6.5V16.5C15.5 17.05 15.05 17.5 14.5 17.5H5.5C4.95 17.5 4.5 17.05 4.5 16.5V3.5C4.5 2.95 4.95 2.5 5.5 2.5Z"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M11 2.5V7H15.5"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <div className="hc-upload-row__meta">
                      <div className="hc-upload-row__name" title={item.name}>
                        {item.name}
                      </div>
                      <div className="hc-upload-row__sub">
                        {item.typeLabel} · {formatBytes(item.sizeBytes)}
                        {res?.document_reference ? ` · ${res.document_reference}` : ''}
                        {res?.message ? ` — ${res.message}` : ''}
                        {!res && item.error ? ` — ${item.error}` : ''}
                      </div>
                    </div>
                    <div
                      className={`hc-upload-row__status ${
                        (res ? res.outcome === 'accepted' : item.valid)
                          ? 'hc-upload-row__status--ready'
                          : 'hc-upload-row__status--error'
                      }`}
                    >
                      <span className={`hc-ws-dot ${dotClass}`} />
                      <span>{statusText}</span>
                    </div>
                    {!uploading && (
                      <button
                        type="button"
                        className="hc-upload-remove-btn"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => removeFile(item.id)}
                      >
                        ×
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <p className="hc-upload-note">
          Demo mode uses simulated SHA-256 extraction. Nothing is validated, approved, or posted automatically.
        </p>

        <div className="hc-ws-card hc-ws-card__pad" style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: '#252a27' }}>
              Processing workflow
            </span>
            <span style={{ fontSize: 11.5, color: '#69736f' }}>
              {batchSummary
                ? `${batchSummary.accepted} accepted · ${batchSummary.duplicates} duplicate · ${batchSummary.rejected} rejected · ${batchSummary.failed} failed`
                : `${validFiles.length} ready · ${files.filter((f) => !f.valid).length} invalid · ${files.length} total`}
            </span>
          </div>
          <PipelineStepper
            ariaLabel="Document upload and processing stages"
            steps={[
              { label: 'Select files', state: files.length > 0 ? 'done' : 'current' },
              {
                label: 'Upload & validate',
                state: uploading ? 'current' : anyProcessed ? 'done' : 'pending',
              },
              {
                label: 'Simulated extraction',
                state: anyAccepted ? 'done' : 'pending',
              },
              {
                label: 'Ready for review',
                state: anyAccepted ? 'done' : 'pending',
              },
            ]}
          />
        </div>
      </section>

      {submitError && (
        <div className="hc-upload-error-banner" role="alert">
          {submitError}
        </div>
      )}

      {/* Bottom Action Bar */}
      <div className="hc-upload-footer">
        <span className="hc-upload-footer__count">
          {uploading
            ? 'Uploading and processing files…'
            : validFiles.length === 0
            ? anyProcessed
              ? 'Batch complete'
              : 'No files ready to process'
            : `${validFiles.length} ${
                validFiles.length === 1 ? 'file' : 'files'
              } ready to process`}
        </span>
        <div className="hc-upload-footer__actions">
          <button
            type="button"
            className="hc-upload-cancel-btn"
            disabled={uploading}
            onClick={() => onNavigate('/workspace/documents')}
          >
            {anyProcessed ? 'Go to documents' : 'Cancel'}
          </button>
          <button
            type="button"
            className="hc-ws-primary-btn"
            disabled={uploading || validFiles.length === 0}
            onClick={() => void handleProcess()}
          >
            <span>
              {uploading
                ? 'Processing…'
                : validFiles.length === 0
                ? 'Upload files'
                : `Upload ${validFiles.length} ${
                    validFiles.length === 1 ? 'file' : 'files'
                  } →`}
            </span>
          </button>
        </div>
      </div>
    </WorkspaceLayout>
  );
};
