export const DEFAULT_MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MiB
export const DEFAULT_MAX_FILES_PER_BATCH = 10;
export const ACCEPTED_UPLOAD_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];

export function formatPaiseINR(paise: number | null | undefined): string {
  if (paise === null || paise === undefined || !Number.isFinite(paise)) {
    return '—';
  }
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(paise));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}₹${rupees.toLocaleString('en-IN')}.${String(rem).padStart(2, '0')}`;
}

export function formatScaledQty(quantityScaled: number): string {
  if (!Number.isFinite(quantityScaled)) return '—';
  if (quantityScaled % 10_000 === 0) return String(quantityScaled / 10_000);
  return (quantityScaled / 10_000).toFixed(4).replace(/\.?0+$/, '');
}

export function formatTaxRateBps(bps: number | null | undefined): string {
  if (bps === null || bps === undefined || !Number.isFinite(bps)) return '—';
  if (bps % 100 === 0) return `${bps / 100}%`;
  return `${(bps / 100).toFixed(2)}%`;
}

export function formatLifecycleStatus(status: string): string {
  switch (status) {
    case 'uploaded':
      return 'Uploaded';
    case 'processing':
      return 'Processing';
    case 'needs_review':
      return 'Needs review';
    case 'validated':
      return 'Validated';
    case 'awaiting_approval':
      return 'Awaiting approval';
    case 'approved':
      return 'Approved';
    case 'exported':
      return 'Exported';
    case 'failed':
      return 'Failed';
    default:
      return status;
  }
}

export function lifecycleStatusDot(
  status: string
): 'amber' | 'green' | 'neutral' | 'blue' | 'red' {
  switch (status) {
    case 'needs_review':
      return 'amber';
    case 'validated':
    case 'approved':
    case 'exported':
      return 'green';
    case 'uploaded':
    case 'processing':
      return 'blue';
    case 'failed':
      return 'red';
    default:
      return 'neutral';
  }
}

export function formatDocumentType(docType: string): string {
  switch (docType) {
    case 'invoice':
      return 'Invoice';
    case 'receipt':
      return 'Receipt';
    case 'unknown':
      return 'Unknown';
    default:
      return docType;
  }
}

export function validateClientUploadFile(
  file: { name: string; size: number },
  maxBytes: number = DEFAULT_MAX_FILE_BYTES
): { valid: boolean; error?: string } {
  const lower = file.name.toLowerCase();
  const hasValidExt = ACCEPTED_UPLOAD_EXTENSIONS.some((ext) => lower.endsWith(ext));
  if (!hasValidExt) {
    return { valid: false, error: 'Unsupported file type. Use PDF, JPG, JPEG, or PNG.' };
  }
  if (file.size === 0) {
    return { valid: false, error: 'File is empty.' };
  }
  if (file.size > maxBytes) {
    const mb = Math.max(1, Math.round(maxBytes / (1024 * 1024)));
    return { valid: false, error: `File exceeds the ${mb} MB limit.` };
  }
  return { valid: true };
}

export function extractDocumentIdFromRoute(path: string): string | null {
  const prefix = '/workspace/documents/';
  if (!path.startsWith(prefix)) return null;
  const rest = path.slice(prefix.length).trim();
  if (!rest || rest.includes('/') || rest === 'review') return null;
  return decodeURIComponent(rest);
}
