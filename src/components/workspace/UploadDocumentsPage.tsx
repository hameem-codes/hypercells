import React, { useRef, useState } from 'react';
import { WorkspaceLayout } from './WorkspaceLayout';
import { PipelineStepper } from '../shared/InteractiveUI';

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
}

const ACCEPTED_EXT = ['.pdf', '.jpg', '.jpeg', '.png'];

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
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<SelectedFile[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);
  const [companyNotice, setCompanyNotice] = useState(false);

  const addFiles = (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0) return;
    setSubmitNotice(null);

    const next: SelectedFile[] = [];
    Array.from(incoming).forEach((file) => {
      const lower = file.name.toLowerCase();
      const hasValidExt = ACCEPTED_EXT.some((ext) => lower.endsWith(ext));
      const isDuplicate = files.some(
        (f) => f.name === file.name && f.sizeBytes === file.size
      );
      if (isDuplicate) return;

      let valid = true;
      let error: string | undefined;

      if (!hasValidExt) {
        valid = false;
        error = 'Unsupported file type. Use PDF, JPG, or PNG.';
      } else if (file.size === 0) {
        valid = false;
        error = 'File is empty.';
      }

      next.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
        file,
        name: file.name,
        typeLabel: getExtLabel(file.name),
        sizeBytes: file.size,
        valid,
        error,
      });
    });

    if (next.length > 0) {
      setFiles((prev) => [...prev, ...next]);
    }
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    setSubmitNotice(null);
  };

  const clearAll = () => {
    setFiles([]);
    setSubmitNotice(null);
  };

  const validFiles = files.filter((f) => f.valid);
  const totalBytes = files.reduce((acc, f) => acc + f.sizeBytes, 0);

  const handleProcess = () => {
    if (validFiles.length === 0) return;
    setSubmitNotice(
      'Upload backend is not connected in this standalone frontend build. Connect your document upload endpoint to submit files.'
    );
  };

  return (
    <WorkspaceLayout
      activeNav="upload"
      breadcrumb="Upload documents"
      onNavigate={onNavigate}
    >
      <div className="hc-dash-header">
        <div>
          <h1 className="hc-dash-title">Upload documents</h1>
          <p className="hc-dash-desc">
            Add purchase invoices and receipts for processing.
          </p>
        </div>
      </div>

      {/* Accounting Company Container */}
      <section className="hc-upload-company" aria-label="Accounting company">
        <div>
          <div className="hc-upload-company__label">Company</div>
          <div className="hc-upload-company__name">ABC Enterprises</div>
        </div>
        <button
          type="button"
          className="hc-ws-action-link"
          onClick={() => setCompanyNotice((prev) => !prev)}
        >
          Change company
        </button>
      </section>

      {companyNotice && (
        <div className="hc-upload-info-banner" role="status">
          Only one authorized accounting company is available in this preview
          workspace.
        </div>
      )}

      {/* Drag and Drop Zone */}
      <div
        className={`hc-dropzone ${dragActive ? 'hc-dropzone--active' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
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
          aria-label="Upload PDF, JPG or PNG documents"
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
          PDF, JPG or PNG · Single or multiple files
        </div>
        <button
          type="button"
          className="hc-upload-browse-btn"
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
          {files.length > 0 && (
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
              <div className="hc-upload-empty__title">No files selected.</div>
              <div className="hc-upload-empty__sub">
                Add purchase invoices or receipts using the upload area above.
              </div>
            </div>
          ) : (
            <ul className="hc-upload-list">
              {files.map((item) => (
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
                      {item.error ? ` — ${item.error}` : ''}
                    </div>
                  </div>
                  <div
                    className={`hc-upload-row__status ${
                      item.valid
                        ? 'hc-upload-row__status--ready'
                        : 'hc-upload-row__status--error'
                    }`}
                  >
                    <span
                      className={`hc-ws-dot ${
                        item.valid ? 'hc-ws-dot--green' : 'hc-ws-dot--red'
                      }`}
                    />
                    <span>{item.valid ? 'Ready' : 'Invalid'}</span>
                  </div>
                  <button
                    type="button"
                    className="hc-upload-remove-btn"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => removeFile(item.id)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="hc-upload-note">
          Document types are detected automatically. Nothing is posted without
          human approval.
        </p>

        <div className="hc-ws-card hc-ws-card__pad" style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: '#252a27' }}>
              Processing workflow
            </span>
            <span style={{ fontSize: 11.5, color: '#69736f' }}>
              {validFiles.length} ready · {files.length - validFiles.length} invalid · {files.length} total
            </span>
          </div>
          <PipelineStepper
            ariaLabel="Document upload and processing stages"
            steps={[
              { label: 'Select files', state: validFiles.length > 0 ? 'done' : 'current' },
              { label: 'Upload received', state: validFiles.length > 0 ? 'current' : 'pending' },
              { label: 'Extraction', state: 'pending' },
              { label: 'Validation', state: 'pending' },
              { label: 'Ready for review', state: 'pending' },
            ]}
          />
        </div>
      </section>

      {submitNotice && (
        <div className="hc-upload-error-banner" role="alert">
          {submitNotice}
        </div>
      )}

      {/* Bottom Action Bar */}
      <div className="hc-upload-footer">
        <span className="hc-upload-footer__count">
          {validFiles.length === 0
            ? 'No files ready to process'
            : `${validFiles.length} ${
                validFiles.length === 1 ? 'file' : 'files'
              } ready to process`}
        </span>
        <div className="hc-upload-footer__actions">
          <button
            type="button"
            className="hc-upload-cancel-btn"
            onClick={() => onNavigate('/workspace/dashboard')}
          >
            Cancel
          </button>
          <button
            type="button"
            className="hc-ws-primary-btn"
            disabled={validFiles.length === 0}
            onClick={handleProcess}
          >
            <span>
              {validFiles.length === 0
                ? 'Process files'
                : `Process ${validFiles.length} ${
                    validFiles.length === 1 ? 'file' : 'files'
                  } →`}
            </span>
          </button>
        </div>
      </div>
    </WorkspaceLayout>
  );
};
