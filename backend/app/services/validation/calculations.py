from __future__ import annotations

import re
from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP

RULESET_VERSION = "1.0.0"

STATE_NAME_TO_CODE = {
    "karnataka": "29",
    "maharashtra": "27",
    "tamil nadu": "33",
    "delhi": "07",
    "gujarat": "24",
    "telangana": "36",
    "andhra pradesh": "37",
    "kerala": "32",
    "west bengal": "19",
    "uttar pradesh": "09",
    "rajasthan": "08",
    "punjab": "03",
    "haryana": "06",
}

STATE_CODE_RE = re.compile(r"\b(\d{2})\b")


def round_paise(value: Decimal) -> int:
    """Round a Decimal paise amount using explicit ROUND_HALF_UP policy."""
    return int(value.quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def expected_line_gross_paise(quantity_scaled: int, unit_price_paise: int) -> int:
    """Compute exact rounded gross amount in paise: quantity (scale 10^4) * unit_price (paise)."""
    return round_paise(
        (Decimal(quantity_scaled) * Decimal(unit_price_paise)) / Decimal(10_000)
    )


def expected_line_taxable_paise(
    quantity_scaled: int,
    unit_price_paise: int,
    discount_paise: int | None = None,
) -> int:
    gross = expected_line_gross_paise(quantity_scaled, unit_price_paise)
    return gross - (discount_paise or 0)


def expected_tax_amount_paise(taxable_paise: int, rate_bps: int) -> int:
    """Compute exact tax in paise from taxable_paise and rate in basis points (18% = 1800)."""
    return round_paise((Decimal(taxable_paise) * Decimal(rate_bps)) / Decimal(10_000))


def extract_state_code(raw: str | None) -> str | None:
    if not raw or not raw.strip():
        return None
    cleaned = raw.strip().lower()
    for name, code in STATE_NAME_TO_CODE.items():
        if name in cleaned:
            return code
    match = STATE_CODE_RE.search(cleaned)
    if match:
        return match.group(1)
    return None


def infer_gst_treatment(
    supplier_gstin: str | None,
    supplier_state: str | None,
    place_of_supply: str | None,
) -> str:
    """Infer 'intrastate', 'interstate', or 'unknown' strictly from supplier vs place of supply."""
    sup_code: str | None = None
    if supplier_gstin and len(supplier_gstin.strip()) >= 2 and supplier_gstin.strip()[:2].isdigit():
        sup_code = supplier_gstin.strip()[:2]
    if sup_code is None:
        sup_code = extract_state_code(supplier_state)

    pos_code = extract_state_code(place_of_supply)
    if not sup_code or not pos_code:
        return "unknown"
    return "intrastate" if sup_code == pos_code else "interstate"


@dataclass(frozen=True)
class CalculatedTotals:
    line_taxable_sum_paise: int
    line_cgst_sum_paise: int
    line_sgst_sum_paise: int
    line_igst_sum_paise: int
    line_total_sum_paise: int
    expected_grand_total_paise: int
    gst_treatment: str
