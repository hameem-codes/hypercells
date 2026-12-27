import assert from 'node:assert/strict';

import {
  canConfirmMapping,
  formatMappingStatus,
  formatMatchMethod,
  validateLedgerInput,
} from '../src/lib/mappings/helpers.ts';

assert.equal(formatMatchMethod('exact_gstin'), 'Exact supplier identifier match');
assert.equal(formatMatchMethod('normalized_name'), 'Supplier name match');
assert.equal(formatMatchMethod('none'), 'No identifier match');

assert.equal(formatMappingStatus('confirmed_for_document'), 'Confirmed');
assert.equal(formatMappingStatus('suggested'), 'Suggestion available');
assert.equal(formatMappingStatus('no_mapping'), 'No mapping found');
assert.equal(formatMappingStatus('identity_missing'), 'Missing supplier identity');

assert.equal(validateLedgerInput('   '), 'Enter a target accounting ledger name.');
assert.equal(validateLedgerInput('Safety Supplies Purchases'), null);

assert.equal(
  canConfirmMapping({ mappingStatus: 'no_mapping', ledgerInput: 'Safety Purchases', isDirty: false }),
  true
);
assert.equal(
  canConfirmMapping({ mappingStatus: 'no_mapping', ledgerInput: 'Safety Purchases', isDirty: true }),
  false
);
assert.equal(
  canConfirmMapping({ mappingStatus: 'identity_missing', ledgerInput: 'Safety Purchases', isDirty: false }),
  false
);

console.log('All frontend mapping helper assertions passed.');
