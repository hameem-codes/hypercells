import assert from 'node:assert/strict';

import {
  auditOutcomeDot,
  formatAuditAction,
  formatAuditOutcome,
} from '../src/lib/audit/helpers.ts';

assert.equal(formatAuditAction('document.uploaded'), 'Document uploaded');
assert.equal(formatAuditAction('delivery.exported'), 'Delivery exported (CSV)');
assert.equal(formatAuditAction('mapping.applied'), 'Vendor mapping applied');
assert.equal(formatAuditAction('custom.unknown_event'), 'custom unknown event');

assert.equal(auditOutcomeDot('success'), 'green');
assert.equal(auditOutcomeDot('attention'), 'amber');
assert.equal(auditOutcomeDot('failed'), 'red');
assert.equal(auditOutcomeDot('blocked'), 'red');

assert.equal(formatAuditOutcome('success'), 'Success');
assert.equal(formatAuditOutcome('attention'), 'Attention');
assert.equal(formatAuditOutcome('failed'), 'Failed');

console.log('All frontend audit helper assertions passed.');
