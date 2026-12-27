from __future__ import annotations

import csv
import io
import json
import zipfile
from dataclasses import dataclass
from decimal import Decimal
from typing import Callable

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.base import utc_now
from app.models import (
    AuditOutcome,
    Delivery,
    DeliveryDestination,
    DeliveryStatus,
    Document,
    DocumentLifecycleStatus,
    DocumentRevision,
    DocumentType,
    ExportArtifact,
    ExportBatch,
    LineItem,
    User,
)
from app.services.approval_service import ApprovalError, assert_export_authorized
from app.services.auth import record_audit_event
from app.services.storage import LocalStorageService, StorageError

INVOICE_HEADER_COLUMNS = [
    "document_ref",
    "revision_number",
    "supplier_name",
    "supplier_gstin",
    "invoice_number",
    "invoice_date",
    "place_of_supply",
    "currency",
    "taxable_amount",
    "cgst",
    "sgst",
    "igst",
    "other_charges",
    "grand_total",
    "approval_id",
    "destination",
]

INVOICE_LINE_ITEM_COLUMNS = [
    "document_ref",
    "revision_number",
    "invoice_number",
    "line_number",
    "description",
    "hsn_sac",
    "quantity",
    "unit",
    "unit_rate",
    "discount",
    "taxable_amount",
    "gst_rate_pct",
    "cgst",
    "sgst",
    "igst",
    "line_total",
]

RECEIPT_COLUMNS = [
    "document_ref",
    "revision_number",
    "supplier_name",
    "receipt_number",
    "receipt_date",
    "currency",
    "total_paid",
    "taxable_amount",
    "cgst",
    "sgst",
    "igst",
    "approval_id",
    "destination",
]

_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


class ExportError(RuntimeError):
    """Structured error raised during export authorization, generation, or download."""

    def __init__(self, code: str, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


def sanitize_csv_text(value: str | None) -> str:
    """Prevent spreadsheet formula injection on untrusted text cells.

    Numeric fields MUST NOT pass through this helper so legitimate negative
    monetary amounts remain numeric.
    """
    if value is None:
        return ""
    if value and (value[0] in _FORMULA_PREFIXES or value.lstrip()[:1] in ("=", "+", "@")):
        return f"'{value}"
    return value


def format_paise_decimal(value: int | None) -> str:
    """Format integer paise as an exact decimal string with 2 fractional digits."""
    if value is None:
        return ""
    sign = "-" if value < 0 else ""
    abs_val = abs(value)
    return f"{sign}{abs_val // 100}.{abs_val % 100:02d}"


def format_quantity_scaled(value: int | None) -> str:
    """Format quantity scaled by 10,000 using exact Decimal (no float rounding)."""
    if value is None:
        return ""
    d = (Decimal(value) / Decimal(10_000)).normalize()
    s = format(d, "f")
    return "0" if s in ("-0", "-0.0") else s


def format_tax_bps(value: int | None) -> str:
    """Format basis points (1800 -> '18.00') without floating-point arithmetic."""
    if value is None:
        return ""
    sign = "-" if value < 0 else ""
    abs_val = abs(value)
    return f"{sign}{abs_val // 100}.{abs_val % 100:02d}"


def _make_idempotency_key(
    company_id: str, document_id: str, revision_id: str, destination: str
) -> str:
    return f"{company_id}:{document_id}:{revision_id}:{destination}"


def _csv_bytes(headers: list[str], rows: list[list[str]]) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(headers)
    writer.writerows(rows)
    return buf.getvalue().encode("utf-8")


@dataclass(frozen=True)
class _AuthorizedTarget:
    document: Document
    revision: DocumentRevision
    approval_id: str
    line_items: list[LineItem]
    existing_delivery: Delivery | None


def _build_csv_artifacts_payload(
    *,
    batch_id: str,
    created_at_iso: str,
    destination: str,
    targets: list[_AuthorizedTarget],
) -> list[tuple[str, str, str, bytes, int]]:
    """Return list of (artifact_type, filename, content_type, data_bytes, record_count)."""
    ordered = sorted(targets, key=lambda t: (t.document.document_ref, t.revision.revision_number))

    inv_header_rows: list[list[str]] = []
    inv_line_rows: list[list[str]] = []
    receipt_rows: list[list[str]] = []

    for t in ordered:
        doc = t.document
        rev = t.revision
        if doc.document_type == DocumentType.INVOICE:
            inv_header_rows.append(
                [
                    sanitize_csv_text(doc.document_ref),
                    str(rev.revision_number),
                    sanitize_csv_text(rev.supplier_name),
                    sanitize_csv_text(rev.supplier_gstin),
                    sanitize_csv_text(rev.reference_number),
                    rev.document_date.isoformat() if rev.document_date else "",
                    sanitize_csv_text(rev.place_of_supply),
                    sanitize_csv_text(rev.currency),
                    format_paise_decimal(rev.taxable_amount_paise),
                    format_paise_decimal(rev.cgst_paise),
                    format_paise_decimal(rev.sgst_paise),
                    format_paise_decimal(rev.igst_paise),
                    format_paise_decimal(rev.other_charges_paise),
                    format_paise_decimal(rev.grand_total_paise),
                    sanitize_csv_text(t.approval_id),
                    destination,
                ]
            )
            for li in sorted(t.line_items, key=lambda item: item.line_position):
                inv_line_rows.append(
                    [
                        sanitize_csv_text(doc.document_ref),
                        str(rev.revision_number),
                        sanitize_csv_text(rev.reference_number),
                        str(li.line_position),
                        sanitize_csv_text(li.description),
                        sanitize_csv_text(li.hsn_sac),
                        format_quantity_scaled(li.quantity_scaled),
                        sanitize_csv_text(li.unit),
                        format_paise_decimal(li.unit_price_paise),
                        format_paise_decimal(li.discount_paise),
                        format_paise_decimal(li.taxable_amount_paise),
                        format_tax_bps(li.tax_rate_bps),
                        format_paise_decimal(li.cgst_paise),
                        format_paise_decimal(li.sgst_paise),
                        format_paise_decimal(li.igst_paise),
                        format_paise_decimal(li.line_total_paise),
                    ]
                )
        elif doc.document_type == DocumentType.RECEIPT:
            receipt_rows.append(
                [
                    sanitize_csv_text(doc.document_ref),
                    str(rev.revision_number),
                    sanitize_csv_text(rev.supplier_name),
                    sanitize_csv_text(rev.reference_number),
                    rev.document_date.isoformat() if rev.document_date else "",
                    sanitize_csv_text(rev.currency),
                    format_paise_decimal(rev.grand_total_paise),
                    format_paise_decimal(rev.taxable_amount_paise),
                    format_paise_decimal(rev.cgst_paise),
                    format_paise_decimal(rev.sgst_paise),
                    format_paise_decimal(rev.igst_paise),
                    sanitize_csv_text(t.approval_id),
                    destination,
                ]
            )

    artifacts: list[tuple[str, str, str, bytes, int]] = []
    if inv_header_rows:
        artifacts.append(
            (
                "invoice_headers_csv",
                "purchase_invoice_headers.csv",
                "text/csv; charset=utf-8",
                _csv_bytes(INVOICE_HEADER_COLUMNS, inv_header_rows),
                len(inv_header_rows),
            )
        )
        artifacts.append(
            (
                "invoice_line_items_csv",
                "purchase_invoice_line_items.csv",
                "text/csv; charset=utf-8",
                _csv_bytes(INVOICE_LINE_ITEM_COLUMNS, inv_line_rows),
                len(inv_line_rows),
            )
        )
    if receipt_rows:
        artifacts.append(
            (
                "receipts_csv",
                "receipts.csv",
                "text/csv; charset=utf-8",
                _csv_bytes(RECEIPT_COLUMNS, receipt_rows),
                len(receipt_rows),
            )
        )

    import hashlib

    manifest = {
        "export_batch_id": batch_id,
        "generated_at": created_at_iso,
        "destination": destination,
        "note": "Generated CSV export. Not posted to Tally or any external accounting system.",
        "documents": [
            {
                "document_ref": t.document.document_ref,
                "document_type": t.document.document_type.value,
                "revision_number": t.revision.revision_number,
                "approval_id": t.approval_id,
                "grand_total": format_paise_decimal(t.revision.grand_total_paise),
                "currency": t.revision.currency,
            }
            for t in ordered
        ],
        "files": [
            {
                "filename": fname,
                "sha256": hashlib.sha256(data).hexdigest(),
                "size_bytes": len(data),
                "record_count": count,
            }
            for _atype, fname, _ctype, data, count in artifacts
        ],
    }
    manifest_bytes = json.dumps(manifest, indent=2, ensure_ascii=False).encode("utf-8")
    artifacts.append(
        (
            "manifest_json",
            "manifest.json",
            "application/json; charset=utf-8",
            manifest_bytes,
            len(ordered),
        )
    )

    zip_buf = io.BytesIO()
    with zipfile.ZipFile(zip_buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        for _atype, fname, _ctype, data, _count in artifacts:
            info = zipfile.ZipInfo(filename=fname, date_time=(2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            zf.writestr(info, data)
    zip_bytes = zip_buf.getvalue()
    bundle_name = f"hypercells_export_{batch_id[:8]}.zip"
    artifacts.append(
        (
            "bundle_zip",
            bundle_name,
            "application/zip",
            zip_bytes,
            len(ordered),
        )
    )
    return artifacts


def create_csv_export(
    *,
    db: Session,
    storage: LocalStorageService,
    company_id: str,
    actor: User,
    destination: str,
    targets_in: list[tuple[str, int]],
    _writer_override: Callable[[LocalStorageService, str, bytes], None] | None = None,
) -> tuple[ExportBatch, list[tuple[Delivery, Document, DocumentRevision, bool]], list[ExportArtifact]]:
    """Authorize, generate, persist, and return an idempotent CSV accounting export.

    All-or-nothing authorization: every requested document is verified through
    `assert_export_authorized()` before any files or delivery rows are written.
    """
    dest = destination.strip().lower()
    if dest != DeliveryDestination.CSV.value:
        raise ExportError(
            "UNSUPPORTED_DESTINATION",
            f"Destination '{destination}' is not supported. Only 'csv' is available.",
            status_code=400,
        )

    # Deduplicate target document IDs while preserving request order
    seen_ids: set[str] = set()
    unique_targets: list[tuple[str, int]] = []
    for doc_id, rev_num in targets_in:
        if doc_id not in seen_ids:
            seen_ids.add(doc_id)
            unique_targets.append((doc_id, rev_num))

    # 1. All-or-nothing authorization check for every requested document
    authorized: list[_AuthorizedTarget] = []
    for doc_id, expected_rev_num in unique_targets:
        doc = db.execute(
            select(Document).where(Document.id == doc_id, Document.company_id == company_id)
        ).scalar_one_or_none()
        if doc is None:
            raise ExportError("DOCUMENT_NOT_FOUND", "Document not found for company.", status_code=404)
        if doc.current_revision != expected_rev_num:
            raise ExportError(
                "STALE_REVISION",
                f"Document {doc.document_ref} is at revision {doc.current_revision}; expected {expected_rev_num}.",
                status_code=409,
            )
        rev = db.execute(
            select(DocumentRevision).where(
                DocumentRevision.document_id == doc.id,
                DocumentRevision.company_id == company_id,
                DocumentRevision.revision_number == doc.current_revision,
            )
        ).scalar_one_or_none()
        if rev is None:
            raise ExportError("REVISION_NOT_FOUND", "Revision not found.", status_code=404)

        try:
            auth = assert_export_authorized(
                db=db,
                company_id=company_id,
                document_id=doc.id,
                revision_id=rev.id,
                destination=dest,
            )
        except ApprovalError as exc:
            raise ExportError(exc.code, exc.message, status_code=exc.status_code) from exc

        existing_deliv = db.execute(
            select(Delivery).where(
                Delivery.company_id == company_id,
                Delivery.document_revision_id == rev.id,
                Delivery.destination == DeliveryDestination.CSV,
            )
        ).scalar_one_or_none()

        items = (
            db.execute(
                select(LineItem)
                .where(LineItem.document_revision_id == rev.id)
                .order_by(LineItem.line_position.asc())
            )
            .scalars()
            .all()
        )
        authorized.append(
            _AuthorizedTarget(
                document=doc,
                revision=rev,
                approval_id=auth.approval.id,
                line_items=list(items),
                existing_delivery=existing_deliv,
            )
        )

    # 2. If EVERY requested document already has a successful exported delivery for the
    # exact same revision & destination, reuse the existing batch/artifacts idempotently.
    all_already_exported = all(
        t.existing_delivery is not None
        and t.existing_delivery.delivery_status == DeliveryStatus.EXPORTED
        for t in authorized
    )
    if all_already_exported:
        first_batch_id = authorized[0].existing_delivery.export_batch_id  # type: ignore[union-attr]
        batch = db.get(ExportBatch, first_batch_id) if first_batch_id else None
        if batch is not None:
            artifacts = (
                db.execute(
                    select(ExportArtifact)
                    .where(
                        ExportArtifact.export_batch_id == batch.id,
                        ExportArtifact.company_id == company_id,
                    )
                    .order_by(ExportArtifact.created_at.asc())
                )
                .scalars()
                .all()
            )
            for t in authorized:
                record_audit_event(
                    db,
                    company_id=company_id,
                    actor_user_id=actor.id,
                    action="export.reused",
                    entity_type="delivery",
                    entity_id=t.existing_delivery.id,  # type: ignore[union-attr]
                    outcome=AuditOutcome.SUCCESS,
                    metadata={
                        "document_ref": t.document.document_ref,
                        "revision_number": t.revision.revision_number,
                        "export_batch_id": batch.id,
                    },
                )
            db.commit()
            delivery_tuples = [
                (t.existing_delivery, t.document, t.revision, True)  # type: ignore[misc]
                for t in authorized
            ]
            return batch, delivery_tuples, list(artifacts)

    # 3. Create new ExportBatch and reserve Delivery rows for documents not yet exported.
    now = utc_now()
    batch = ExportBatch(
        company_id=company_id,
        requested_by_user_id=actor.id,
        destination=DeliveryDestination.CSV,
        status=DeliveryStatus.PROCESSING,
        document_count=len(authorized),
        reused_count=sum(
            1
            for t in authorized
            if t.existing_delivery is not None
            and t.existing_delivery.delivery_status == DeliveryStatus.EXPORTED
        ),
        created_at=now,
    )
    db.add(batch)
    db.flush()

    reserved_rows: list[tuple[Delivery, _AuthorizedTarget, bool]] = []
    for t in authorized:
        if t.existing_delivery is not None:
            if t.existing_delivery.delivery_status == DeliveryStatus.EXPORTED:
                reserved_rows.append((t.existing_delivery, t, True))
                continue
            # Retry failed/interrupted delivery
            t.existing_delivery.delivery_status = DeliveryStatus.PROCESSING
            t.existing_delivery.attempt_count = int(t.existing_delivery.attempt_count or 1) + 1
            t.existing_delivery.error_details = None
            t.existing_delivery.export_batch_id = batch.id
            reserved_rows.append((t.existing_delivery, t, False))
            continue

        idem_key = _make_idempotency_key(company_id, t.document.id, t.revision.id, dest)
        delivery = Delivery(
            company_id=company_id,
            document_id=t.document.id,
            document_revision_id=t.revision.id,
            approval_id=t.approval_id,
            destination=DeliveryDestination.CSV,
            delivery_status=DeliveryStatus.PROCESSING,
            idempotency_key=idem_key,
            export_batch_id=batch.id,
            revision_number=t.revision.revision_number,
            exported_amount_paise=t.revision.grand_total_paise,
            currency=t.revision.currency,
            requested_by_user_id=actor.id,
            attempt_count=1,
            created_at=now,
        )
        db.add(delivery)
        reserved_rows.append((delivery, t, False))

    try:
        db.flush()
    except IntegrityError as exc:
        db.rollback()
        raise ExportError(
            "EXPORT_CONFLICT",
            "Concurrent export already reserved this revision and destination. Please refresh.",
            status_code=409,
        ) from exc

    # 4. Generate files safely and track written keys so we can clean up on failure.
    written_keys: list[str] = []
    artifact_rows: list[ExportArtifact] = []
    try:
        payloads = _build_csv_artifacts_payload(
            batch_id=batch.id,
            created_at_iso=now.isoformat(),
            destination=dest,
            targets=authorized,
        )
        bundle_sha = ""
        bundle_size = 0
        bundle_key = ""
        for atype, fname, ctype, data, rec_count in payloads:
            storage_key = f"{company_id}/{batch.id}/{fname}"
            if _writer_override is not None:
                _writer_override(storage, storage_key, data)
            else:
                storage.write_bytes("exports", storage_key, data, overwrite=False)
            written_keys.append(storage_key)
            sha = storage.calculate_sha256(data)
            size = len(data)
            if atype == "bundle_zip":
                bundle_sha = sha
                bundle_size = size
                bundle_key = storage_key
            art = ExportArtifact(
                export_batch_id=batch.id,
                company_id=company_id,
                artifact_type=atype,
                filename=fname,
                content_type=ctype,
                storage_key=storage_key,
                sha256=sha,
                size_bytes=size,
                record_count=rec_count,
                created_at=now,
            )
            db.add(art)
            artifact_rows.append(art)

        completed_at = utc_now()
        batch.status = DeliveryStatus.EXPORTED
        batch.completed_at = completed_at

        for delivery, t, reused in reserved_rows:
            if reused:
                record_audit_event(
                    db,
                    company_id=company_id,
                    actor_user_id=actor.id,
                    action="export.reused",
                    entity_type="delivery",
                    entity_id=delivery.id,
                    outcome=AuditOutcome.SUCCESS,
                    metadata={
                        "document_ref": t.document.document_ref,
                        "revision_number": t.revision.revision_number,
                        "export_batch_id": batch.id,
                    },
                )
                continue
            delivery.delivery_status = DeliveryStatus.EXPORTED
            delivery.completed_at = completed_at
            delivery.export_storage_key = bundle_key if len(reserved_rows) == 1 else delivery.export_storage_key
            delivery.export_sha256 = bundle_sha
            delivery.export_size_bytes = bundle_size
            t.document.lifecycle_status = DocumentLifecycleStatus.EXPORTED
            record_audit_event(
                db,
                company_id=company_id,
                actor_user_id=actor.id,
                action="delivery.exported",
                entity_type="delivery",
                entity_id=delivery.id,
                outcome=AuditOutcome.SUCCESS,
                metadata={
                    "document_ref": t.document.document_ref,
                    "revision_number": t.revision.revision_number,
                    "approval_id": t.approval_id,
                    "destination": dest,
                    "export_batch_id": batch.id,
                    "bundle_sha256": bundle_sha,
                },
            )

        record_audit_event(
            db,
            company_id=company_id,
            actor_user_id=actor.id,
            action="export.generated",
            entity_type="export_batch",
            entity_id=batch.id,
            outcome=AuditOutcome.SUCCESS,
            metadata={
                "destination": dest,
                "document_count": len(authorized),
                "reused_count": batch.reused_count,
                "artifact_count": len(artifact_rows),
            },
        )
        db.commit()
    except Exception as exc:
        db.rollback()
        for key in written_keys:
            try:
                path = storage.resolve_path("exports", key)
                if path.exists():
                    path.unlink()
            except Exception:
                pass
        # Record safe failure state without marking any document exported
        err_msg = str(exc) if isinstance(exc, (StorageError, ExportError)) else "Export file generation failed."
        try:
            fail_batch = ExportBatch(
                company_id=company_id,
                requested_by_user_id=actor.id,
                destination=DeliveryDestination.CSV,
                status=DeliveryStatus.FAILED,
                document_count=len(authorized),
                reused_count=0,
                created_at=now,
                completed_at=utc_now(),
                error_details=err_msg,
            )
            db.add(fail_batch)
            db.flush()
            record_audit_event(
                db,
                company_id=company_id,
                actor_user_id=actor.id,
                action="export.failed",
                entity_type="export_batch",
                entity_id=fail_batch.id,
                outcome=AuditOutcome.FAILED,
                metadata={"destination": dest, "error": err_msg},
            )
            db.commit()
        except Exception:
            db.rollback()
        raise ExportError("EXPORT_GENERATION_FAILED", err_msg, status_code=500) from exc

    delivery_tuples = [(d, t.document, t.revision, reused) for d, t, reused in reserved_rows]
    return batch, delivery_tuples, artifact_rows
