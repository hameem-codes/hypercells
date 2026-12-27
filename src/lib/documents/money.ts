/**
 * String-based exact decimal parsing/formatting helpers.
 * Avoids binary floating-point rounding errors on monetary, quantity, and tax-rate inputs.
 */

const DECIMAL_RE = /^\d+(?:\.\d+)?$/;

function parseScaledInteger(raw: string, scaleDecimals: number): number | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;
  if (!DECIMAL_RE.test(cleaned)) {
    throw new Error('Enter a valid non-negative decimal number.');
  }
  const [whole, frac = ''] = cleaned.split('.');
  if (frac.length > scaleDecimals) {
    throw new Error(`Maximum ${scaleDecimals} decimal places allowed.`);
  }
  const paddedFrac = frac.padEnd(scaleDecimals, '0');
  const value = Number(`${whole}${paddedFrac}`);
  if (!Number.isSafeInteger(value)) {
    throw new Error('Value is out of supported range.');
  }
  return value;
}

export function parseRupeesToPaise(raw: string): number | null {
  return parseScaledInteger(raw, 2);
}

export function paiseToRupeesInput(paise: number | null | undefined): string {
  if (paise === null || paise === undefined || !Number.isFinite(paise)) return '';
  const abs = Math.abs(Math.trunc(paise));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${paise < 0 ? '-' : ''}${rupees}.${String(rem).padStart(2, '0')}`;
}

export function parseQtyToScaled(raw: string): number | null {
  return parseScaledInteger(raw, 4);
}

export function scaledToQtyInput(scaled: number | null | undefined): string {
  if (scaled === null || scaled === undefined || !Number.isFinite(scaled)) return '';
  if (scaled % 10_000 === 0) return String(scaled / 10_000);
  return (scaled / 10_000).toFixed(4).replace(/\.?0+$/, '');
}

export function parsePercentToBps(raw: string): number | null {
  const bps = parseScaledInteger(raw, 2);
  if (bps !== null && bps > 10_000) {
    throw new Error('Tax rate must be between 0% and 100%.');
  }
  return bps;
}

export function bpsToPercentInput(bps: number | null | undefined): string {
  if (bps === null || bps === undefined || !Number.isFinite(bps)) return '';
  if (bps % 100 === 0) return String(bps / 100);
  return (bps / 100).toFixed(2).replace(/\.?0+$/, '');
}

export function formatFindingAmount(raw: string | null | undefined, relatedField: string | null): string {
  if (raw === null || raw === undefined) return '—';
  if (relatedField && relatedField.includes('paise') && /^\-?\d+$/.test(raw)) {
    const n = Number(raw);
    const abs = Math.abs(Math.trunc(n));
    const rupees = Math.floor(abs / 100);
    const rem = abs % 100;
    return `${n < 0 ? '-' : ''}₹${rupees.toLocaleString('en-IN')}.${String(rem).padStart(2, '0')}`;
  }
  return raw;
}
