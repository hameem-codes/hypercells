"""Deterministic generator for the Hypercells Phase 1.3 demonstration dataset.

Generates:
  - 3 A4 PDF invoices (selectable text, ReportLab invariant=1 for determinism)
  - 1 high-resolution thermal JPEG receipt (Pillow)
  - 4 JSON fixtures distinguishing ground_truth vs extracted_result
  - manifest.json with real SHA-256 hashes and file sizes

All identities, addresses, and GSTIN-like identifiers are strictly fictional.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

DEMO_ROOT = Path(__file__).resolve().parent
DOCS_DIR = DEMO_ROOT / "documents"
FIXTURES_DIR = DEMO_ROOT / "fixtures"

DISCLAIMER = "DEMONSTRATION DOCUMENT — NOT FOR ACCOUNTING OR TAX USE"

BUYER = {
    "name": "ABC Enterprises",
    "address": "14 Demo Business Park, Bengaluru, Karnataka 560001",
    "state": "Karnataka",
    "state_code": "29",
    "gstin": "29DEMO0000A1Z0",
}

SUPPLIERS = {
    "abc_industrial": {
        "name": "ABC Industrial Supplies",
        "address": "42 Fictional Industrial Estate, Bengaluru, Karnataka 560058",
        "state": "Karnataka",
        "state_code": "29",
        "gstin": "29DEMO1111B1Z1",
    },
    "metro_office": {
        "name": "Metro Office Supplies",
        "address": "88 Sample Trade Centre, Pune, Maharashtra 411001",
        "state": "Maharashtra",
        "state_code": "27",
        "gstin": "27DEMO2222C1Z2",
    },
    "office_mart": {
        "name": "Office Mart",
        "address": "7 Example Stationery Lane, Bengaluru, Karnataka 560011",
        "state": "Karnataka",
        "state_code": "29",
        "gstin": None,
    },
}


def _fmt_inr(paise: int) -> str:
    rupees, rem = divmod(paise, 100)
    return f"Rs. {rupees:,.0f}.{rem:02d}"


def _fmt_qty(quantity_scaled: int) -> str:
    if quantity_scaled % 10_000 == 0:
        return str(quantity_scaled // 10_000)
    return f"{quantity_scaled / 10_000:.4f}".rstrip("0").rstrip(".")


def _generate_invoice_pdf(
    output_path: Path,
    *,
    supplier: dict[str, Any],
    invoice_no: str,
    invoice_date_display: str,
    place_of_supply: str,
    items: list[dict[str, Any]],
    taxable_paise: int,
    cgst_paise: int,
    sgst_paise: int,
    igst_paise: int,
    grand_total_paise: int,
) -> None:
    pdf = canvas.Canvas(str(output_path), pagesize=A4, invariant=1)
    pdf.setTitle(f"Tax Invoice {invoice_no}")
    pdf.setAuthor("Hypercells Demo Generator")
    pdf.setSubject("Fictional Demonstration Invoice")

    width, height = A4
    margin_x = 18 * mm
    y = height - 20 * mm

    # Header band
    pdf.setFillColor(colors.HexColor("#192F28"))
    pdf.rect(margin_x, y - 16 * mm, width - 2 * margin_x, 16 * mm, fill=1, stroke=0)
    pdf.setFillColor(colors.white)
    pdf.setFont("Helvetica-Bold", 16)
    pdf.drawString(margin_x + 6 * mm, y - 10 * mm, "TAX INVOICE")
    pdf.setFont("Helvetica", 9)
    pdf.drawRightString(width - margin_x - 6 * mm, y - 10 * mm, "FICTIONAL DEMO COPY")

    y -= 24 * mm
    pdf.setFillColor(colors.HexColor("#20332E"))
    pdf.setFont("Helvetica-Bold", 11)
    pdf.drawString(margin_x, y, supplier["name"])
    pdf.setFont("Helvetica", 9)
    pdf.setFillColor(colors.HexColor("#46524F"))
    pdf.drawString(margin_x, y - 5 * mm, supplier["address"])
    pdf.drawString(margin_x, y - 9.5 * mm, f"State: {supplier['state']} ({supplier['state_code']})")
    pdf.drawString(margin_x, y - 14 * mm, f"GSTIN (synthetic): {supplier['gstin']}")

    # Invoice meta box on right
    meta_x = width - margin_x - 72 * mm
    pdf.setStrokeColor(colors.HexColor("#D0D7D2"))
    pdf.setFillColor(colors.HexColor("#F7F8F6"))
    pdf.rect(meta_x, y - 15 * mm, 72 * mm, 19 * mm, fill=1, stroke=1)
    pdf.setFillColor(colors.HexColor("#20332E"))
    pdf.setFont("Helvetica-Bold", 9)
    pdf.drawString(meta_x + 3 * mm, y - 1 * mm, f"Invoice No: {invoice_no}")
    pdf.setFont("Helvetica", 9)
    pdf.drawString(meta_x + 3 * mm, y - 6 * mm, f"Invoice Date: {invoice_date_display}")
    pdf.drawString(meta_x + 3 * mm, y - 11 * mm, f"Place of Supply: {place_of_supply}")

    # Bill To section
    y -= 28 * mm
    pdf.setStrokeColor(colors.HexColor("#E1E5E1"))
    pdf.line(margin_x, y + 4 * mm, width - margin_x, y + 4 * mm)
    pdf.setFont("Helvetica-Bold", 9)
    pdf.setFillColor(colors.HexColor("#69736F"))
    pdf.drawString(margin_x, y, "BILL TO")
    pdf.setFont("Helvetica-Bold", 11)
    pdf.setFillColor(colors.HexColor("#20332E"))
    pdf.drawString(margin_x, y - 5.5 * mm, BUYER["name"])
    pdf.setFont("Helvetica", 9)
    pdf.setFillColor(colors.HexColor("#46524F"))
    pdf.drawString(margin_x, y - 10.5 * mm, BUYER["address"])
    pdf.drawString(margin_x, y - 15 * mm, f"GSTIN (synthetic): {BUYER['gstin']}")

    # Line items table header
    y -= 27 * mm
    col_x = [margin_x, margin_x + 82 * mm, margin_x + 104 * mm, margin_x + 132 * mm, width - margin_x]
    pdf.setFillColor(colors.HexColor("#EDF2EE"))
    pdf.rect(margin_x, y - 7 * mm, width - 2 * margin_x, 8 * mm, fill=1, stroke=0)
    pdf.setFillColor(colors.HexColor("#20332E"))
    pdf.setFont("Helvetica-Bold", 9)
    pdf.drawString(col_x[0] + 2 * mm, y - 4.2 * mm, "Description")
    pdf.drawRightString(col_x[2] - 2 * mm, y - 4.2 * mm, "Qty")
    pdf.drawRightString(col_x[3] - 2 * mm, y - 4.2 * mm, "Unit Rate")
    pdf.drawRightString(col_x[4] - 2 * mm, y - 4.2 * mm, "Taxable Amount")

    y -= 13 * mm
    pdf.setFont("Helvetica", 9.5)
    for idx, item in enumerate(items):
        pdf.setFillColor(colors.HexColor("#20332E"))
        pdf.drawString(col_x[0] + 2 * mm, y, f"{idx + 1}. {item['description']}")
        pdf.drawRightString(col_x[2] - 2 * mm, y, _fmt_qty(item["quantity_scaled"]))
        pdf.drawRightString(col_x[3] - 2 * mm, y, _fmt_inr(item["unit_price_paise"]))
        pdf.drawRightString(col_x[4] - 2 * mm, y, _fmt_inr(item["taxable_amount_paise"]))
        pdf.setStrokeColor(colors.HexColor("#E7EAE6"))
        pdf.line(margin_x, y - 3.5 * mm, width - margin_x, y - 3.5 * mm)
        y -= 9 * mm

    # Totals panel
    y -= 6 * mm
    box_x = width - margin_x - 80 * mm
    rows: list[tuple[str, str, bool]] = [
        ("Taxable Amount", _fmt_inr(taxable_paise), False),
        ("CGST", _fmt_inr(cgst_paise), False),
        ("SGST", _fmt_inr(sgst_paise), False),
        ("IGST", _fmt_inr(igst_paise), False),
        ("Grand Total", _fmt_inr(grand_total_paise), True),
    ]
    for label, value, is_total in rows:
        if is_total:
            pdf.setFillColor(colors.HexColor("#EDF2EE"))
            pdf.rect(box_x, y - 3 * mm, 80 * mm, 9 * mm, fill=1, stroke=0)
            pdf.setFont("Helvetica-Bold", 11)
            pdf.setFillColor(colors.HexColor("#192F28"))
        else:
            pdf.setFont("Helvetica", 9.5)
            pdf.setFillColor(colors.HexColor("#46524F"))
        pdf.drawString(box_x + 3 * mm, y, label)
        pdf.drawRightString(width - margin_x - 3 * mm, y, value)
        y -= 8.5 * mm if not is_total else 11 * mm

    # Footer disclaimer
    pdf.setStrokeColor(colors.HexColor("#DDE1DD"))
    pdf.line(margin_x, 22 * mm, width - margin_x, 22 * mm)
    pdf.setFont("Helvetica-Bold", 8.5)
    pdf.setFillColor(colors.HexColor("#69736F"))
    pdf.drawCentredString(width / 2, 16 * mm, DISCLAIMER)

    pdf.showPage()
    pdf.save()


def _load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = (
        ["C:/Windows/Fonts/consolab.ttf", "C:/Windows/Fonts/arialbd.ttf"]
        if bold
        else ["C:/Windows/Fonts/consola.ttf", "C:/Windows/Fonts/arial.ttf"]
    )
    for path in candidates:
        if Path(path).is_file():
            try:
                return ImageFont.truetype(path, size=size)
            except OSError:
                continue
    return ImageFont.load_default()


def _generate_receipt_jpg(output_path: Path, supplier: dict[str, Any], items: list[dict[str, Any]], total_paise: int) -> None:
    width, height = 600, 960
    img = Image.new("RGB", (width, height), color=(252, 251, 247))
    draw = ImageDraw.Draw(img)

    f_title = _load_font(28, bold=True)
    f_sub = _load_font(18, bold=False)
    f_body = _load_font(19, bold=False)
    f_bold = _load_font(21, bold=True)
    f_foot = _load_font(13, bold=True)

    ink = (32, 42, 38)
    muted = (96, 108, 102)
    rule = (176, 184, 178)

    y = 48
    draw.text((width // 2, y), supplier["name"], fill=ink, font=f_title, anchor="mt")
    y += 40
    draw.text((width // 2, y), "7 Example Stationery Lane", fill=muted, font=f_sub, anchor="mt")
    y += 26
    draw.text((width // 2, y), "Bengaluru, Karnataka 560011", fill=muted, font=f_sub, anchor="mt")
    y += 38
    draw.line([(40, y), (width - 40, y)], fill=rule, width=2)
    y += 26

    draw.text((40, y), "EXPENSE RECEIPT", fill=ink, font=f_bold)
    y += 34
    draw.text((40, y), "Receipt No: OM/2026/004", fill=ink, font=f_body)
    y += 28
    draw.text((40, y), "Date: 19 Dec 2026", fill=ink, font=f_body)
    y += 28
    draw.text((40, y), f"Customer: {BUYER['name']}", fill=muted, font=f_body)
    y += 36
    draw.line([(40, y), (width - 40, y)], fill=rule, width=2)
    y += 24

    draw.text((40, y), "ITEM", fill=muted, font=f_sub)
    draw.text((340, y), "QTY", fill=muted, font=f_sub)
    draw.text((width - 40, y), "AMOUNT", fill=muted, font=f_sub, anchor="ra")
    y += 34

    for item in items:
        draw.text((40, y), item["description"], fill=ink, font=f_body)
        y += 28
        qty_rate = f"{_fmt_qty(item['quantity_scaled'])} x {_fmt_inr(item['unit_price_paise'])}"
        draw.text((56, y), qty_rate, fill=muted, font=f_sub)
        draw.text((width - 40, y), _fmt_inr(item["line_total_paise"]), fill=ink, font=f_body, anchor="ra")
        y += 46

    y += 10
    draw.line([(40, y), (width - 40, y)], fill=ink, width=2)
    y += 28
    draw.text((40, y), "TOTAL PAID", fill=ink, font=f_title)
    draw.text((width - 40, y), _fmt_inr(total_paise), fill=ink, font=f_title, anchor="ra")
    y += 50
    draw.text((40, y), "Payment: Card (Fictional)", fill=muted, font=f_sub)
    y += 28
    draw.text((40, y), "Tax breakdown: Not separately stated", fill=muted, font=f_sub)
    y += 54
    draw.line([(40, y), (width - 40, y)], fill=rule, width=2)
    y += 28
    draw.text((width // 2, y), "Thank you for your purchase!", fill=muted, font=f_sub, anchor="mt")
    y += 48
    draw.text((width // 2, y), DISCLAIMER, fill=muted, font=f_foot, anchor="mt")

    img.save(str(output_path), format="JPEG", quality=92, optimize=False)


def _sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def build_dataset() -> None:
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    FIXTURES_DIR.mkdir(parents=True, exist_ok=True)

    abc = SUPPLIERS["abc_industrial"]
    metro = SUPPLIERS["metro_office"]
    mart = SUPPLIERS["office_mart"]

    samples: list[dict[str, Any]] = [
        {
            "sample_id": "abc_invoice_001",
            "filename": "ABC_Invoice_001.pdf",
            "fixture_file": "abc_invoice_001.json",
            "mime_type": "application/pdf",
            "document_type": "invoice",
            "supplier": abc,
            "reference_number": "ABC/2026/001",
            "document_date": "2026-12-10",
            "document_date_display": "10 Dec 2026",
            "place_of_supply": "Karnataka (29)",
            "taxable_paise": 1_000_000,
            "cgst_paise": 90_000,
            "sgst_paise": 90_000,
            "igst_paise": 0,
            "grand_total_paise": 1_180_000,
            "extracted_grand_total_override": 1_130_000,  # Deliberate ₹500 discrepancy
            "items": [
                {
                    "line_position": 1,
                    "description": "Industrial Safety Gloves",
                    "quantity_scaled": 200_000,  # 20.0000
                    "unit": "pairs",
                    "unit_price_paise": 25_000,  # ₹250.00
                    "taxable_amount_paise": 500_000,  # ₹5,000.00
                    "tax_rate_bps": 1800,
                    "cgst_paise": 45_000,
                    "sgst_paise": 45_000,
                    "igst_paise": 0,
                    "line_total_paise": 590_000,
                },
                {
                    "line_position": 2,
                    "description": "Protective Safety Helmets",
                    "quantity_scaled": 100_000,  # 10.0000
                    "unit": "pcs",
                    "unit_price_paise": 50_000,  # ₹500.00
                    "taxable_amount_paise": 500_000,  # ₹5,000.00
                    "tax_rate_bps": 1800,
                    "cgst_paise": 45_000,
                    "sgst_paise": 45_000,
                    "igst_paise": 0,
                    "line_total_paise": 590_000,
                },
            ],
        },
        {
            "sample_id": "metro_invoice_002",
            "filename": "Metro_Invoice_002.pdf",
            "fixture_file": "metro_invoice_002.json",
            "mime_type": "application/pdf",
            "document_type": "invoice",
            "supplier": metro,
            "reference_number": "METRO/2026/002",
            "document_date": "2026-12-12",
            "document_date_display": "12 Dec 2026",
            "place_of_supply": "Karnataka (29)",
            "taxable_paise": 500_000,
            "cgst_paise": 0,
            "sgst_paise": 0,
            "igst_paise": 90_000,
            "grand_total_paise": 590_000,
            "extracted_grand_total_override": None,
            "items": [
                {
                    "line_position": 1,
                    "description": "Office Printer Paper",
                    "quantity_scaled": 100_000,  # 10.0000
                    "unit": "reams",
                    "unit_price_paise": 30_000,  # ₹300.00
                    "taxable_amount_paise": 300_000,  # ₹3,000.00
                    "tax_rate_bps": 1800,
                    "cgst_paise": 0,
                    "sgst_paise": 0,
                    "igst_paise": 54_000,
                    "line_total_paise": 354_000,
                },
                {
                    "line_position": 2,
                    "description": "Desktop Organizers",
                    "quantity_scaled": 100_000,  # 10.0000
                    "unit": "pcs",
                    "unit_price_paise": 20_000,  # ₹200.00
                    "taxable_amount_paise": 200_000,  # ₹2,000.00
                    "tax_rate_bps": 1800,
                    "cgst_paise": 0,
                    "sgst_paise": 0,
                    "igst_paise": 36_000,
                    "line_total_paise": 236_000,
                },
            ],
        },
        {
            "sample_id": "abc_invoice_003",
            "filename": "ABC_Invoice_003.pdf",
            "fixture_file": "abc_invoice_003.json",
            "mime_type": "application/pdf",
            "document_type": "invoice",
            "supplier": abc,
            "reference_number": "ABC/2026/003",
            "document_date": "2026-12-15",
            "document_date_display": "15 Dec 2026",
            "place_of_supply": "Karnataka (29)",
            "taxable_paise": 300_000,
            "cgst_paise": 27_000,
            "sgst_paise": 27_000,
            "igst_paise": 0,
            "grand_total_paise": 354_000,
            "extracted_grand_total_override": None,
            "items": [
                {
                    "line_position": 1,
                    "description": "Industrial Safety Gloves",
                    "quantity_scaled": 80_000,  # 8.0000
                    "unit": "pairs",
                    "unit_price_paise": 25_000,  # ₹250.00
                    "taxable_amount_paise": 200_000,  # ₹2,000.00
                    "tax_rate_bps": 1800,
                    "cgst_paise": 18_000,
                    "sgst_paise": 18_000,
                    "igst_paise": 0,
                    "line_total_paise": 236_000,
                },
                {
                    "line_position": 2,
                    "description": "Protective Safety Helmets",
                    "quantity_scaled": 20_000,  # 2.0000
                    "unit": "pcs",
                    "unit_price_paise": 50_000,  # ₹500.00
                    "taxable_amount_paise": 100_000,  # ₹1,000.00
                    "tax_rate_bps": 1800,
                    "cgst_paise": 9_000,
                    "sgst_paise": 9_000,
                    "igst_paise": 0,
                    "line_total_paise": 118_000,
                },
            ],
        },
        {
            "sample_id": "office_receipt",
            "filename": "Office_Receipt.jpg",
            "fixture_file": "office_receipt.json",
            "mime_type": "image/jpeg",
            "document_type": "receipt",
            "supplier": mart,
            "reference_number": "OM/2026/004",
            "document_date": "2026-12-19",
            "document_date_display": "19 Dec 2026",
            "place_of_supply": "Karnataka (29)",
            "taxable_paise": None,
            "cgst_paise": None,
            "sgst_paise": None,
            "igst_paise": None,
            "grand_total_paise": 145_000,
            "extracted_grand_total_override": None,
            "items": [
                {
                    "line_position": 1,
                    "description": "Office Notebooks",
                    "quantity_scaled": 50_000,
                    "unit": "pcs",
                    "unit_price_paise": 15_000,
                    "taxable_amount_paise": 75_000,
                    "tax_rate_bps": None,
                    "cgst_paise": None,
                    "sgst_paise": None,
                    "igst_paise": None,
                    "line_total_paise": 75_000,
                },
                {
                    "line_position": 2,
                    "description": "Ballpoint Pen Packs",
                    "quantity_scaled": 40_000,
                    "unit": "packs",
                    "unit_price_paise": 10_000,
                    "taxable_amount_paise": 40_000,
                    "tax_rate_bps": None,
                    "cgst_paise": None,
                    "sgst_paise": None,
                    "igst_paise": None,
                    "line_total_paise": 40_000,
                },
                {
                    "line_position": 3,
                    "description": "Desk Accessories",
                    "quantity_scaled": 20_000,
                    "unit": "pcs",
                    "unit_price_paise": 15_000,
                    "taxable_amount_paise": 30_000,
                    "tax_rate_bps": None,
                    "cgst_paise": None,
                    "sgst_paise": None,
                    "igst_paise": None,
                    "line_total_paise": 30_000,
                },
            ],
        },
    ]

    manifest_entries = []
    for sample in samples:
        doc_path = DOCS_DIR / sample["filename"]
        if sample["document_type"] == "invoice":
            _generate_invoice_pdf(
                doc_path,
                supplier=sample["supplier"],
                invoice_no=sample["reference_number"],
                invoice_date_display=sample["document_date_display"],
                place_of_supply=sample["place_of_supply"],
                items=sample["items"],
                taxable_paise=sample["taxable_paise"],
                cgst_paise=sample["cgst_paise"],
                sgst_paise=sample["sgst_paise"],
                igst_paise=sample["igst_paise"],
                grand_total_paise=sample["grand_total_paise"],
            )
        else:
            _generate_receipt_jpg(
                doc_path,
                supplier=sample["supplier"],
                items=sample["items"],
                total_paise=sample["grand_total_paise"],
            )

        ground_truth = {
            "supplier_name": sample["supplier"]["name"],
            "supplier_gstin": sample["supplier"]["gstin"],
            "supplier_state": sample["supplier"]["state"],
            "reference_number": sample["reference_number"],
            "document_date": sample["document_date"],
            "place_of_supply": sample["place_of_supply"],
            "currency": "INR",
            "taxable_amount_paise": sample["taxable_paise"],
            "cgst_paise": sample["cgst_paise"],
            "sgst_paise": sample["sgst_paise"],
            "igst_paise": sample["igst_paise"],
            "other_charges_paise": 0 if sample["document_type"] == "invoice" else None,
            "grand_total_paise": sample["grand_total_paise"],
            "line_items": sample["items"],
        }

        extracted_result = json.loads(json.dumps(ground_truth))
        discrepancies = []
        if sample["extracted_grand_total_override"] is not None:
            extracted_result["grand_total_paise"] = sample["extracted_grand_total_override"]
            discrepancies.append(
                {
                    "field": "grand_total_paise",
                    "ground_truth_value": sample["grand_total_paise"],
                    "extracted_value": sample["extracted_grand_total_override"],
                    "reason": (
                        "Intentional Rs. 500 simulated extraction discrepancy to be caught "
                        "by the real financial validation engine in Phase 1.5."
                    ),
                }
            )

        fixture = {
            "fixture_version": 1,
            "sample_id": sample["sample_id"],
            "filename": sample["filename"],
            "document_type": sample["document_type"],
            "ground_truth": ground_truth,
            "extracted_result": extracted_result,
            "intentional_discrepancies": discrepancies,
        }
        fixture_path = FIXTURES_DIR / sample["fixture_file"]
        fixture_path.write_text(json.dumps(fixture, indent=2) + "\n", encoding="utf-8")

        manifest_entries.append(
            {
                "sample_id": sample["sample_id"],
                "document_path": f"documents/{sample['filename']}",
                "fixture_path": f"fixtures/{sample['fixture_file']}",
                "sha256": _sha256(doc_path),
                "mime_type": sample["mime_type"],
                "file_size_bytes": doc_path.stat().st_size,
                "document_type": sample["document_type"],
                "fixture_version": 1,
            }
        )

    manifest = {"manifest_version": 1, "samples": manifest_entries}
    (DEMO_ROOT / "manifest.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Generated {len(manifest_entries)} demonstration documents, fixtures, and manifest.json.")


if __name__ == "__main__":
    build_dataset()
