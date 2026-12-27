import type { WorkspaceSummaryResponse } from '../api/types';

export function isWorkspaceRoute(path: string): boolean {
  return path === '/workspace' || path.startsWith('/workspace/');
}

export function formatRoleLabel(role: string): string {
  const cleaned = role.trim();
  if (!cleaned) return 'User';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function classifyAuthError(status: number, code: string): 'unauthorized' | 'network' | 'other' {
  if (status === 401) return 'unauthorized';
  if (status === 0 || code === 'network_error' || code === 'aborted') return 'network';
  return 'other';
}

export function createEmptyWorkspaceSummary(): WorkspaceSummaryResponse {
  return {
    total_documents: 0,
    uploaded_documents: 0,
    processing_documents: 0,
    needs_review_documents: 0,
    validated_documents: 0,
    pending_approvals: 0,
    approved_documents: 0,
    exported_documents: 0,
    failed_documents: 0,
    deliveries: 0,
    learned_mappings: 0,
  };
}

export function toStatusBreakdown(summary: WorkspaceSummaryResponse) {
  const posted = summary.exported_documents;
  const needsReview = summary.needs_review_documents;
  const awaitingApproval = summary.pending_approvals;
  const other = Math.max(
    0,
    summary.total_documents - posted - needsReview - awaitingApproval
  );

  return [
    { key: 'posted' as const, label: 'Exported', count: posted, color: '#38634E' },
    { key: 'needsReview' as const, label: 'Needs review', count: needsReview, color: '#E8C992' },
    {
      key: 'awaitingApproval' as const,
      label: 'Awaiting approval',
      count: awaitingApproval,
      color: '#9DBB9D',
    },
    { key: 'other' as const, label: 'Other', count: other, color: '#D5DDD5' },
  ];
}
