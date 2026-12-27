import assert from 'node:assert/strict';

import {
  buildExportPayload,
  canExportDocument,
  deliveryStatusDot,
  formatBytes,
  formatDeliveryStatus,
} from '../src/lib/deliveries/helpers.ts';

assert.equal(formatDeliveryStatus('exported'), 'CSV exported');
assert.equal(formatDeliveryStatus('processing'), 'Generating');
assert.equal(formatDeliveryStatus('pending'), 'Pending');
assert.equal(formatDeliveryStatus('failed'), 'Failed');

assert.equal(deliveryStatusDot('exported'), 'positive');
assert.equal(deliveryStatusDot('processing'), 'warning');
assert.equal(deliveryStatusDot('failed'), 'danger');

assert.equal(canExportDocument('approved'), true);
assert.equal(canExportDocument('exported'), true);
assert.equal(canExportDocument('validated'), false);
assert.equal(canExportDocument('needs_review'), false);
assert.equal(canExportDocument('awaiting_approval'), false);

assert.equal(formatBytes(512), '512 B');
assert.equal(formatBytes(2048), '2.0 KB');
assert.equal(formatBytes(null), '—');

assert.deepEqual(
  buildExportPayload([{ document_id: 'd1', revision_number: 2 }]),
  {
    destination: 'csv',
    documents: [{ document_id: 'd1', expected_revision_number: 2 }],
  }
);

console.log('All frontend delivery helper assertions passed.');
