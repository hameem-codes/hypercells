import assert from 'node:assert/strict';

import {
  ALLOWED_DATE_FORMATS,
  ALLOWED_TIMEZONES,
  formatIntegrationStatus,
  formatMetricOrDash,
  integrationStatusDot,
  validateWorkspaceName,
} from '../src/lib/workspace/helpers.ts';

assert.equal(formatIntegrationStatus('available'), 'Available');
assert.equal(formatIntegrationStatus('simulated'), 'Simulated');
assert.equal(formatIntegrationStatus('disconnected'), 'Not connected');
assert.equal(formatIntegrationStatus('unavailable'), 'Unavailable');

assert.equal(integrationStatusDot('available'), 'green');
assert.equal(integrationStatusDot('simulated'), 'amber');
assert.equal(integrationStatusDot('degraded'), 'red');
assert.equal(integrationStatusDot('disconnected'), 'neutral');

assert.equal(validateWorkspaceName('   '), 'Workspace name cannot be empty.');
assert.equal(validateWorkspaceName('ABC Enterprises'), null);

assert.equal(formatMetricOrDash(null, '%'), '—');
assert.equal(formatMetricOrDash(undefined), '—');
assert.equal(formatMetricOrDash(98, '%'), '98%');

assert.ok(ALLOWED_TIMEZONES.includes('Asia/Kolkata'));
assert.ok(ALLOWED_DATE_FORMATS.includes('DD/MM/YYYY'));

console.log('All frontend workspace helper assertions passed.');
