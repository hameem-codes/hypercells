export const ALLOWED_DATE_FORMATS = [
  'DD/MM/YYYY',
  'DD MMM YYYY',
  'YYYY-MM-DD',
  'MM/DD/YYYY',
] as const;

export const ALLOWED_TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
] as const;

export function formatIntegrationStatus(status: string): string {
  switch (status) {
    case 'available':
      return 'Available';
    case 'simulated':
      return 'Simulated';
    case 'disconnected':
      return 'Not connected';
    case 'degraded':
      return 'Degraded';
    case 'unavailable':
      return 'Unavailable';
    default:
      return status;
  }
}

export function integrationStatusDot(status: string): 'green' | 'amber' | 'red' | 'neutral' {
  switch (status) {
    case 'available':
      return 'green';
    case 'simulated':
      return 'amber';
    case 'degraded':
      return 'red';
    default:
      return 'neutral';
  }
}

export function validateWorkspaceName(value: string): string | null {
  const cleaned = value.trim();
  if (!cleaned) return 'Workspace name cannot be empty.';
  if (cleaned.length > 160) return 'Workspace name must be 160 characters or fewer.';
  return null;
}

export function formatMetricOrDash(value: number | null | undefined, suffix = ''): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${value}${suffix}`;
}
