export function formatDeliveryStatus(status: string): string {
  switch (status) {
    case 'exported':
      return 'CSV exported';
    case 'processing':
      return 'Generating';
    case 'pending':
      return 'Pending';
    case 'failed':
      return 'Failed';
    default:
      return status;
  }
}

export function deliveryStatusDot(status: string): 'positive' | 'warning' | 'danger' | 'neutral' {
  switch (status) {
    case 'exported':
      return 'positive';
    case 'processing':
    case 'pending':
      return 'warning';
    case 'failed':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function canExportDocument(lifecycleStatus: string): boolean {
  return lifecycleStatus === 'approved' || lifecycleStatus === 'exported';
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildExportPayload(
  targets: Array<{ document_id: string; revision_number: number }>
): {
  destination: 'csv';
  documents: Array<{ document_id: string; expected_revision_number: number }>;
} {
  return {
    destination: 'csv',
    documents: targets.map((t) => ({
      document_id: t.document_id,
      expected_revision_number: t.revision_number,
    })),
  };
}
