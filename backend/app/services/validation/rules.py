from __future__ import annotations

import re
from dataclasses import dataclass

from app.models.enums import DocumentType, ValidationOutcome, ValidationSeverity
from app.services.validation.calculations import (
    CalculatedTotals,
    expected_line_taxable_paise,
    expected_tax_amount_paise,
    extract_state_code,
    infer_gst_treatment,
)

# Narrowly scoped synthetic GSTINs used in the Phase 1.3 fictional demo dataset.
# Allowed as NON-BLOCKING warnings ONLY when Settings.demo_enabled is True.
SYNTHETIC_DEMO_GSTINS = frozenset(
    {
        "29DEMO0000A1Z0",
        "29DEMO1111B1Z1",
        "27DEMO2222C1Z2",
    }
)

# Standard 15-character Indian GSTIN structural format
GSTIN_FORMAT_RE = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")


@dataclass(frozen=True)
class Finding:
    code: str
    severity: ValidationSeverity
    outcome: ValidationOutcome
    message: str
    related_field: str | None = None
    line_item_position: int | None = None
    expected_value: str | None = None
    actual_value: str | None = None
    difference_value: str | None = None
    blocking: bool = False


def normalize_identity(raw: str | None) -> str:
    if not raw:
        return ""
    return re.sub(r"\s+", " ", raw.strip().lower())


def _paise_str(value: int | None) -> str | None:
    return None if value is None else str(value)


def validate_invoice_revision(
    *,
    supplier_name: str | None,
    supplier_gstin: str | None,
    supplier_state: str | None,
    reference_number: str | None,
    document_date: object | None,
    place_of_supply: str | None,
    currency: str | None,
    taxable_amount_paise: int | None,
    cgst_paise: int | None,
    sgst_paise: int | None,
    igst_paise: int | None,
    other_charges_paise: int | None,
    grand_total_paise: int | None,
    line_items: list[dict[str, object]],
    demo_enabled: bool,
    duplicate_refs: list[str],
) -> tuple[list[Finding], CalculatedTotals]:
    findings: list[Finding] = []

    # Required header fields
    if not (supplier_name or "").strip():
        findings.append(
            Finding(
                code="REQUIRED_FIELD_MISSING",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="Supplier name is required for purchase invoices.",
                related_field="supplier_name",
                blocking=True,
            )
        )
    if not (reference_number or "").strip():
        findings.append(
            Finding(
                code="REQUIRED_FIELD_MISSING",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="Invoice number is required.",
                related_field="reference_number",
                blocking=True,
            )
        )
    if document_date is None:
        findings.append(
            Finding(
                code="REQUIRED_FIELD_MISSING",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="Invoice date is required.",
                related_field="document_date",
                blocking=True,
            )
        )
    if not (currency or "").strip():
        findings.append(
            Finding(
                code="REQUIRED_FIELD_MISSING",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="Currency is required.",
                related_field="currency",
                blocking=True,
            )
        )

    # GSTIN format / demo-only synthetic warning
    if supplier_gstin and supplier_gstin.strip():
        gstin_up = supplier_gstin.strip().upper()
        if demo_enabled and gstin_up in SYNTHETIC_DEMO_GSTINS:
            findings.append(
                Finding(
                    code="DEMO_GSTIN_UNVERIFIED",
                    severity=ValidationSeverity.WARNING,
                    outcome=ValidationOutcome.WARNING,
                    message=(
                        f"Synthetic demo GSTIN ({gstin_up}) is permitted in local demo mode only "
                        "and is not verified against any government registry."
                    ),
                    related_field="supplier_gstin",
                    actual_value=gstin_up,
                    blocking=False,
                )
            )
        elif not GSTIN_FORMAT_RE.match(gstin_up):
            findings.append(
                Finding(
                    code="INVALID_GSTIN_FORMAT",
                    severity=ValidationSeverity.ERROR,
                    outcome=ValidationOutcome.FAIL,
                    message=f"Supplier GSTIN '{gstin_up}' does not match the 15-character GSTIN format.",
                    related_field="supplier_gstin",
                    actual_value=gstin_up,
                    blocking=True,
                )
            )

        # State code consistency when both GSTIN and place/state exist
        if supplier_state:
            state_code = extract_state_code(supplier_state)
            if state_code and gstin_up[:2].isdigit() and gstin_up[:2] != state_code:
                findings.append(
                    Finding(
                        code="GST_TREATMENT_INCONSISTENT",
                        severity=ValidationSeverity.WARNING,
                        outcome=ValidationOutcome.WARNING,
                        message="Supplier GSTIN state code does not match supplier state.",
                        related_field="supplier_gstin",
                        expected_value=state_code,
                        actual_value=gstin_up[:2],
                        blocking=False,
                    )
                )

    gst_treatment = infer_gst_treatment(supplier_gstin, supplier_state, place_of_supply)
    if gst_treatment == "unknown":
        findings.append(
            Finding(
                code="GST_TREATMENT_UNKNOWN",
                severity=ValidationSeverity.WARNING,
                outcome=ValidationOutcome.WARNING,
                message="Supplier state or place of supply is missing; GST treatment could not be determined.",
                related_field="place_of_supply",
                blocking=False,
            )
        )

    # Line items
    if not line_items:
        findings.append(
            Finding(
                code="REQUIRED_FIELD_MISSING",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="At least one line item is required for purchase invoices.",
                related_field="line_items",
                blocking=True,
            )
        )

    line_taxable_sum = 0
    line_cgst_sum = 0
    line_sgst_sum = 0
    line_igst_sum = 0
    line_total_sum = 0

    for item in line_items:
        pos = int(item["line_position"])  # type: ignore[arg-type]
        desc = str(item.get("description") or "").strip()
        qty = int(item.get("quantity_scaled") or 0)
        rate = int(item.get("unit_price_paise") or 0)
        discount = int(item.get("discount_paise") or 0) if item.get("discount_paise") is not None else 0
        taxable = int(item.get("taxable_amount_paise") or 0)
        tax_rate_bps = item.get("tax_rate_bps")
        cgst = int(item.get("cgst_paise") or 0) if item.get("cgst_paise") is not None else 0
        sgst = int(item.get("sgst_paise") or 0) if item.get("sgst_paise") is not None else 0
        igst = int(item.get("igst_paise") or 0) if item.get("igst_paise") is not None else 0
        line_total = int(item.get("line_total_paise") or 0)

        if not desc:
            findings.append(
                Finding(
                    code="REQUIRED_FIELD_MISSING",
                    severity=ValidationSeverity.ERROR,
                    outcome=ValidationOutcome.FAIL,
                    message=f"Line {pos}: Description is required.",
                    related_field=f"line_items[{pos - 1}].description",
                    line_item_position=pos,
                    blocking=True,
                )
            )
        if qty <= 0:
            findings.append(
                Finding(
                    code="INVALID_QUANTITY",
                    severity=ValidationSeverity.ERROR,
                    outcome=ValidationOutcome.FAIL,
                    message=f"Line {pos}: Quantity must be greater than zero.",
                    related_field=f"line_items[{pos - 1}].quantity_scaled",
                    line_item_position=pos,
                    actual_value=str(qty),
                    blocking=True,
                )
            )
        if rate < 0:
            findings.append(
                Finding(
                    code="INVALID_AMOUNT",
                    severity=ValidationSeverity.ERROR,
                    outcome=ValidationOutcome.FAIL,
                    message=f"Line {pos}: Unit price cannot be negative.",
                    related_field=f"line_items[{pos - 1}].unit_price_paise",
                    line_item_position=pos,
                    actual_value=str(rate),
                    blocking=True,
                )
            )

        exp_taxable = expected_line_taxable_paise(qty, rate, discount)
        if qty > 0 and rate >= 0 and taxable != exp_taxable:
            findings.append(
                Finding(
                    code="LINE_AMOUNT_MISMATCH",
                    severity=ValidationSeverity.ERROR,
                    outcome=ValidationOutcome.FAIL,
                    message=f"Line {pos}: Taxable amount does not match quantity × unit rate − discount.",
                    related_field=f"line_items[{pos - 1}].taxable_amount_paise",
                    line_item_position=pos,
                    expected_value=str(exp_taxable),
                    actual_value=str(taxable),
                    difference_value=str(taxable - exp_taxable),
                    blocking=True,
                )
            )

        if tax_rate_bps is not None:
            bps = int(tax_rate_bps)  # type: ignore[arg-type]
            if bps < 0 or bps > 10000:
                findings.append(
                    Finding(
                        code="INVALID_TAX_RATE",
                        severity=ValidationSeverity.ERROR,
                        outcome=ValidationOutcome.FAIL,
                        message=f"Line {pos}: Tax rate must be between 0% and 100%.",
                        related_field=f"line_items[{pos - 1}].tax_rate_bps",
                        line_item_position=pos,
                        actual_value=str(bps),
                        blocking=True,
                    )
                )
            elif gst_treatment in ("intrastate", "interstate"):
                exp_tax = expected_tax_amount_paise(taxable, bps)
                if gst_treatment == "intrastate":
                    exp_cgst = exp_tax // 2
                    exp_sgst = exp_tax - exp_cgst
                    if igst != 0:
                        findings.append(
                            Finding(
                                code="GST_TREATMENT_INCONSISTENT",
                                severity=ValidationSeverity.ERROR,
                                outcome=ValidationOutcome.FAIL,
                                message=f"Line {pos}: IGST should be 0 for intra-state supply.",
                                related_field=f"line_items[{pos - 1}].igst_paise",
                                line_item_position=pos,
                                expected_value="0",
                                actual_value=str(igst),
                                blocking=True,
                            )
                        )
                    if cgst != exp_cgst or sgst != exp_sgst:
                        findings.append(
                            Finding(
                                code="TAX_AMOUNT_MISMATCH",
                                severity=ValidationSeverity.ERROR,
                                outcome=ValidationOutcome.FAIL,
                                message=f"Line {pos}: CGST/SGST do not match the stated tax rate.",
                                related_field=f"line_items[{pos - 1}].cgst_paise",
                                line_item_position=pos,
                                expected_value=f"{exp_cgst}/{exp_sgst}",
                                actual_value=f"{cgst}/{sgst}",
                                blocking=True,
                            )
                        )
                else:
                    if cgst != 0 or sgst != 0:
                        findings.append(
                            Finding(
                                code="GST_TREATMENT_INCONSISTENT",
                                severity=ValidationSeverity.ERROR,
                                outcome=ValidationOutcome.FAIL,
                                message=f"Line {pos}: CGST/SGST should be 0 for interstate supply.",
                                related_field=f"line_items[{pos - 1}].cgst_paise",
                                line_item_position=pos,
                                expected_value="0/0",
                                actual_value=f"{cgst}/{sgst}",
                                blocking=True,
                            )
                        )
                    if igst != exp_tax:
                        findings.append(
                            Finding(
                                code="TAX_AMOUNT_MISMATCH",
                                severity=ValidationSeverity.ERROR,
                                outcome=ValidationOutcome.FAIL,
                                message=f"Line {pos}: IGST does not match the stated tax rate.",
                                related_field=f"line_items[{pos - 1}].igst_paise",
                                line_item_position=pos,
                                expected_value=str(exp_tax),
                                actual_value=str(igst),
                                difference_value=str(igst - exp_tax),
                                blocking=True,
                            )
                        )

        line_taxable_sum += taxable
        line_cgst_sum += cgst
        line_sgst_sum += sgst
        line_igst_sum += igst
        line_total_sum += line_total

    # Header arithmetic checks
    eff_taxable = taxable_amount_paise if taxable_amount_paise is not None else line_taxable_sum
    eff_cgst = cgst_paise if cgst_paise is not None else 0
    eff_sgst = sgst_paise if sgst_paise is not None else 0
    eff_igst = igst_paise if igst_paise is not None else 0
    eff_other = other_charges_paise if other_charges_paise is not None else 0

    if taxable_amount_paise is None:
        findings.append(
            Finding(
                code="REQUIRED_FIELD_MISSING",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="Taxable amount is required.",
                related_field="taxable_amount_paise",
                blocking=True,
            )
        )
    elif line_items and taxable_amount_paise != line_taxable_sum:
        findings.append(
            Finding(
                code="TAXABLE_TOTAL_MISMATCH",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="Header taxable amount does not match the sum of line items.",
                related_field="taxable_amount_paise",
                expected_value=str(line_taxable_sum),
                actual_value=str(taxable_amount_paise),
                difference_value=str(taxable_amount_paise - line_taxable_sum),
                blocking=True,
            )
        )

    if cgst_paise is not None and line_items and cgst_paise != line_cgst_sum:
        findings.append(
            Finding(
                code="CGST_AMOUNT_MISMATCH",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="Header CGST does not match the sum of line-item CGST.",
                related_field="cgst_paise",
                expected_value=str(line_cgst_sum),
                actual_value=str(cgst_paise),
                difference_value=str(cgst_paise - line_cgst_sum),
                blocking=True,
            )
        )
    if sgst_paise is not None and line_items and sgst_paise != line_sgst_sum:
        findings.append(
            Finding(
                code="SGST_AMOUNT_MISMATCH",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="Header SGST does not match the sum of line-item SGST.",
                related_field="sgst_paise",
                expected_value=str(line_sgst_sum),
                actual_value=str(sgst_paise),
                difference_value=str(sgst_paise - line_sgst_sum),
                blocking=True,
            )
        )
    if igst_paise is not None and line_items and igst_paise != line_igst_sum:
        findings.append(
            Finding(
                code="IGST_AMOUNT_MISMATCH",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="Header IGST does not match the sum of line-item IGST.",
                related_field="igst_paise",
                expected_value=str(line_igst_sum),
                actual_value=str(igst_paise),
                difference_value=str(igst_paise - line_igst_sum),
                blocking=True,
            )
        )

    if gst_treatment == "intrastate" and eff_igst != 0:
        findings.append(
            Finding(
                code="GST_TREATMENT_INCONSISTENT",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="IGST must be 0 for an intra-state invoice.",
                related_field="igst_paise",
                expected_value="0",
                actual_value=str(eff_igst),
                blocking=True,
            )
        )
    if gst_treatment == "interstate" and (eff_cgst != 0 or eff_sgst != 0):
        findings.append(
            Finding(
                code="GST_TREATMENT_INCONSISTENT",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="CGST and SGST must be 0 for an interstate invoice.",
                related_field="cgst_paise",
                expected_value="0",
                actual_value=f"{eff_cgst}/{eff_sgst}",
                blocking=True,
            )
        )

    expected_grand = eff_taxable + eff_cgst + eff_sgst + eff_igst + eff_other
    if grand_total_paise is None:
        findings.append(
            Finding(
                code="REQUIRED_FIELD_MISSING",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="Grand total is required.",
                related_field="grand_total_paise",
                blocking=True,
            )
        )
    elif grand_total_paise != expected_grand:
        diff = expected_grand - grand_total_paise
        findings.append(
            Finding(
                code="GRAND_TOTAL_MISMATCH",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message=(
                    f"Grand total mismatch: expected {expected_grand} paise, "
                    f"got {grand_total_paise} paise (difference {diff} paise)."
                ),
                related_field="grand_total_paise",
                expected_value=str(expected_grand),
                actual_value=str(grand_total_paise),
                difference_value=str(abs(diff)),
                blocking=True,
            )
        )

    if duplicate_refs:
        findings.append(
            Finding(
                code="DUPLICATE_INVOICE",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message=(
                    f"Another document ({', '.join(duplicate_refs)}) has the same supplier "
                    f"and invoice number."
                ),
                related_field="reference_number",
                actual_value=_paise_str(None) or reference_number,
                blocking=True,
            )
        )

    totals = CalculatedTotals(
        line_taxable_sum_paise=line_taxable_sum,
        line_cgst_sum_paise=line_cgst_sum,
        line_sgst_sum_paise=line_sgst_sum,
        line_igst_sum_paise=line_igst_sum,
        line_total_sum_paise=line_total_sum,
        expected_grand_total_paise=expected_grand,
        gst_treatment=gst_treatment,
    )
    return findings, totals


def validate_receipt_revision(
    *,
    supplier_name: str | None,
    document_date: object | None,
    currency: str | None,
    grand_total_paise: int | None,
    line_items: list[dict[str, object]],
) -> tuple[list[Finding], CalculatedTotals]:
    findings: list[Finding] = []
    if not (supplier_name or "").strip():
        findings.append(
            Finding(
                code="REQUIRED_FIELD_MISSING",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="Supplier or merchant name is required for receipts.",
                related_field="supplier_name",
                blocking=True,
            )
        )
    if document_date is None:
        findings.append(
            Finding(
                code="REQUIRED_FIELD_MISSING",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="Receipt date is required.",
                related_field="document_date",
                blocking=True,
            )
        )
    if not (currency or "").strip():
        findings.append(
            Finding(
                code="REQUIRED_FIELD_MISSING",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="Currency is required.",
                related_field="currency",
                blocking=True,
            )
        )
    if grand_total_paise is None:
        findings.append(
            Finding(
                code="REQUIRED_FIELD_MISSING",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message="Total paid is required for receipts.",
                related_field="grand_total_paise",
                blocking=True,
            )
        )

    line_sum = 0
    for item in line_items:
        pos = int(item["line_position"])  # type: ignore[arg-type]
        qty = int(item.get("quantity_scaled") or 0)
        rate = int(item.get("unit_price_paise") or 0)
        line_total = int(item.get("line_total_paise") or 0)
        if qty <= 0:
            findings.append(
                Finding(
                    code="INVALID_QUANTITY",
                    severity=ValidationSeverity.ERROR,
                    outcome=ValidationOutcome.FAIL,
                    message=f"Line {pos}: Quantity must be greater than zero.",
                    related_field=f"line_items[{pos - 1}].quantity_scaled",
                    line_item_position=pos,
                    blocking=True,
                )
            )
        exp_line = expected_line_taxable_paise(qty, rate, None)
        if qty > 0 and rate >= 0 and line_total != exp_line:
            findings.append(
                Finding(
                    code="LINE_AMOUNT_MISMATCH",
                    severity=ValidationSeverity.ERROR,
                    outcome=ValidationOutcome.FAIL,
                    message=f"Line {pos}: Line total does not match quantity × unit rate.",
                    related_field=f"line_items[{pos - 1}].line_total_paise",
                    line_item_position=pos,
                    expected_value=str(exp_line),
                    actual_value=str(line_total),
                    difference_value=str(line_total - exp_line),
                    blocking=True,
                )
            )
        line_sum += line_total

    expected_grand = line_sum if line_items else (grand_total_paise or 0)
    if line_items and grand_total_paise is not None and grand_total_paise != line_sum:
        diff = abs(line_sum - grand_total_paise)
        findings.append(
            Finding(
                code="GRAND_TOTAL_MISMATCH",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message=(
                    f"Receipt total mismatch: line items sum to {line_sum} paise, "
                    f"stated total is {grand_total_paise} paise."
                ),
                related_field="grand_total_paise",
                expected_value=str(line_sum),
                actual_value=str(grand_total_paise),
                difference_value=str(diff),
                blocking=True,
            )
        )

    totals = CalculatedTotals(
        line_taxable_sum_paise=line_sum,
        line_cgst_sum_paise=0,
        line_sgst_sum_paise=0,
        line_igst_sum_paise=0,
        line_total_sum_paise=line_sum,
        expected_grand_total_paise=expected_grand,
        gst_treatment="not_applicable",
    )
    return findings, totals


def validate_unknown_document() -> tuple[list[Finding], CalculatedTotals]:
    return (
        [
            Finding(
                code="MANUAL_ENTRY_REQUIRED",
                severity=ValidationSeverity.ERROR,
                outcome=ValidationOutcome.FAIL,
                message=(
                    "Classify this document as an Invoice or Receipt and complete "
                    "required financial fields before validation can pass."
                ),
                related_field="document_type",
                blocking=True,
            )
        ],
        CalculatedTotals(0, 0, 0, 0, 0, 0, "unknown"),
    )
