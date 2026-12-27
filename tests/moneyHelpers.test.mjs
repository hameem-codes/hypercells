import assert from 'node:assert/strict';
import {
  bpsToPercentInput,
  formatFindingAmount,
  paiseToRupeesInput,
  parsePercentToBps,
  parseQtyToScaled,
  parseRupeesToPaise,
  scaledToQtyInput,
} from '../src/lib/documents/money.ts';

// 1. Exact decimal-to-paise conversion (no floating-point drift)
assert.equal(parseRupeesToPaise('11800.00'), 1_180_000);
assert.equal(parseRupeesToPaise('11,300.50'), 1_130_050);
assert.equal(parseRupeesToPaise('0'), 0);
assert.equal(parseRupeesToPaise(''), null);
assert.equal(parseRupeesToPaise('   '), null);
assert.throws(() => parseRupeesToPaise('10.123'));
assert.throws(() => parseRupeesToPaise('-5'));

// 2. Round-trip paise <-> rupees input
assert.equal(paiseToRupeesInput(1_180_000), '11800.00');
assert.equal(paiseToRupeesInput(null), '');

// 3. Quantity scaling (10^4)
assert.equal(parseQtyToScaled('20'), 200_000);
assert.equal(parseQtyToScaled('2.5'), 25_000);
assert.equal(parseQtyToScaled(''), null);
assert.equal(scaledToQtyInput(25_000), '2.5');
assert.throws(() => parseQtyToScaled('1.12345'));

// 4. Tax rate basis points (10^2)
assert.equal(parsePercentToBps('18'), 1800);
assert.equal(parsePercentToBps('9.5'), 950);
assert.equal(parsePercentToBps(''), null);
assert.equal(bpsToPercentInput(1800), '18');
assert.throws(() => parsePercentToBps('120'));

// 5. Validation finding formatting
assert.equal(formatFindingAmount('1180000', 'grand_total_paise'), '₹11,800.00');
assert.equal(formatFindingAmount('50000', 'grand_total_paise'), '₹500.00');
assert.equal(formatFindingAmount(null, 'grand_total_paise'), '—');

console.log('All 5 frontend money/decimal helper assertions passed.');
