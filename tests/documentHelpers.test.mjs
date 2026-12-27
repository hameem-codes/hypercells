import assert from 'node:assert/strict';
import {
  extractDocumentIdFromRoute,
  formatDocumentType,
  formatLifecycleStatus,
  formatPaiseINR,
  formatScaledQty,
  formatTaxRateBps,
  lifecycleStatusDot,
  validateClientUploadFile,
} from '../src/lib/documents/helpers.ts';

// 1. Exact INR formatting from integer paise (null stays —, never ₹0)
assert.equal(formatPaiseINR(1_130_000), '₹11,300.00');
assert.equal(formatPaiseINR(590_000), '₹5,900.00');
assert.equal(formatPaiseINR(0), '₹0.00');
assert.equal(formatPaiseINR(null), '—');
assert.equal(formatPaiseINR(undefined), '—');

// 2. Quantity and tax rate formatting
assert.equal(formatScaledQty(200_000), '20');
assert.equal(formatScaledQty(25_000), '2.5');
assert.equal(formatTaxRateBps(1800), '18%');
assert.equal(formatTaxRateBps(null), '—');

// 3. Status/type labels & dots
assert.equal(formatLifecycleStatus('needs_review'), 'Needs review');
assert.equal(lifecycleStatusDot('needs_review'), 'amber');
assert.equal(lifecycleStatusDot('failed'), 'red');
assert.equal(formatDocumentType('receipt'), 'Receipt');

// 4. Client file validation
assert.equal(validateClientUploadFile({ name: 'invoice.PDF', size: 1024 }).valid, true);
assert.equal(validateClientUploadFile({ name: 'empty.pdf', size: 0 }).valid, false);
assert.equal(validateClientUploadFile({ name: 'bad.exe', size: 500 }).valid, false);
assert.equal(validateClientUploadFile({ name: 'huge.pdf', size: 25 * 1024 * 1024 }).valid, false);

// 5. Dynamic route extraction
assert.equal(extractDocumentIdFromRoute('/workspace/documents/abc-123'), 'abc-123');
assert.equal(extractDocumentIdFromRoute('/workspace/documents/review'), null);
assert.equal(extractDocumentIdFromRoute('/workspace/documents'), null);

console.log('All 5 frontend document helper assertions passed.');
