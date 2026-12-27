const ACTION_LABELS: Record<string, string> = {
  'auth.login.succeeded': 'Signed in',
  'auth.logout': 'Signed out',
  'document.uploaded': 'Document uploaded',
  'document.duplicate_detected': 'Duplicate upload detected',
  'document.extraction.completed': 'Simulated extraction completed',
  'document.extraction.manual_required': 'Manual entry required',
  'document.extraction.failed': 'Extraction failed',
  'document.revision.created': 'Financial revision saved',
  'document.validation.passed': 'Financial validation passed',
  'document.validation.passed_with_warnings': 'Validation passed with warnings',
  'document.validation.failed': 'Financial validation failed',
  'approval.requested': 'Approval requested',
  'approval.approved': 'Approval granted',
  'approval.returned': 'Returned for correction',
  'approval.superseded': 'Pending approval superseded',
  'approval.authorization.invalidated': 'Approval authorization invalidated',
  'export.generated': 'CSV export generated',
  'export.reused': 'Existing CSV export reused',
  'export.failed': 'CSV export failed',
  'export.download_requested': 'Artifact download requested',
  'delivery.exported': 'Delivery exported (CSV)',
  'mapping.created': 'Vendor mapping created',
  'mapping.confirmed': 'Vendor mapping confirmed',
  'mapping.updated': 'Vendor mapping updated',
  'mapping.deactivated': 'Vendor mapping deactivated',
  'mapping.applied': 'Vendor mapping applied',
};

export function formatAuditAction(action: string): string {
  return ACTION_LABELS[action] ?? action.replace(/[._]/g, ' ');
}

export function auditOutcomeDot(outcome: string): 'green' | 'amber' | 'red' | 'neutral' {
  switch (outcome) {
    case 'success':
      return 'green';
    case 'attention':
      return 'amber';
    case 'blocked':
    case 'failed':
      return 'red';
    default:
      return 'neutral';
  }
}

export function formatAuditOutcome(outcome: string): string {
  switch (outcome) {
    case 'success':
      return 'Success';
    case 'attention':
      return 'Attention';
    case 'blocked':
      return 'Blocked';
    case 'failed':
      return 'Failed';
    default:
      return outcome;
  }
}
