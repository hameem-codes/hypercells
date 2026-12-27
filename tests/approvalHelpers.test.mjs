import assert from 'node:assert/strict';
import {
  approvalStatusDot,
  canRequestApproval,
  formatApprovalStatus,
  requiresWarningAck,
  validateReturnReason,
} from '../src/lib/approvals/helpers.ts';

assert.equal(
  canRequestApproval({
    lifecycleStatus: 'validated',
    isDirty: false,
    blockingErrorCount: 0,
    hasValidationRun: true,
  }),
  true
);
assert.equal(
  canRequestApproval({
    lifecycleStatus: 'validated',
    isDirty: true,
    blockingErrorCount: 0,
    hasValidationRun: true,
  }),
  false
);
assert.equal(
  canRequestApproval({
    lifecycleStatus: 'needs_review',
    isDirty: false,
    blockingErrorCount: 1,
    hasValidationRun: true,
  }),
  false
);

assert.equal(formatApprovalStatus('invalidated'), 'Superseded');
assert.equal(approvalStatusDot('approved'), 'green');
assert.equal(approvalStatusDot('returned'), 'red');
assert.equal(requiresWarningAck(1), true);
assert.equal(requiresWarningAck(0), false);
assert.equal(validateReturnReason('   ').valid, false);
assert.equal(validateReturnReason('Fix invoice date').valid, true);
assert.equal(validateReturnReason('x'.repeat(501)).valid, false);

console.log('All frontend approval helper assertions passed.');
