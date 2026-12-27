export function canRequestApproval(params: {
  lifecycleStatus: string;
  isDirty: boolean;
  blockingErrorCount: number;
  hasValidationRun: boolean;
}): boolean {
  return (
    params.lifecycleStatus === 'validated' &&
    !params.isDirty &&
    params.blockingErrorCount === 0 &&
    params.hasValidationRun
  );
}

export function formatApprovalStatus(status: string): string {
  switch (status) {
    case 'pending':
      return 'Pending';
    case 'approved':
      return 'Approved';
    case 'returned':
      return 'Returned';
    case 'invalidated':
      return 'Superseded';
    default:
      return status;
  }
}

export function approvalStatusDot(status: string): 'amber' | 'green' | 'red' | 'neutral' {
  switch (status) {
    case 'pending':
      return 'amber';
    case 'approved':
      return 'green';
    case 'returned':
      return 'red';
    default:
      return 'neutral';
  }
}

export function validateReturnReason(raw: string): { valid: boolean; error?: string } {
  const cleaned = raw.trim();
  if (!cleaned) {
    return { valid: false, error: 'A return reason is required.' };
  }
  if (cleaned.length > 500) {
    return { valid: false, error: 'Return reason must be 500 characters or fewer.' };
  }
  return { valid: true };
}

export function requiresWarningAck(warningCount: number): boolean {
  return warningCount > 0;
}
