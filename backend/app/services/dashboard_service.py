from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.base import utc_now
from app.models import (
    Approval,
    ApprovalStatus,
    AuditEvent,
    Delivery,
    DeliveryStatus,
    Document,
    DocumentLifecycleStatus,
    DocumentRevision,
    DocumentType,
    LearnedMapping,
)


def compute_workspace_summary(db: Session, company_id: str) -> dict[str, int]:
    """Single authoritative source of truth for workspace counts."""
    status_rows = db.execute(
        select(Document.lifecycle_status, func.count(Document.id))
        .where(Document.company_id == company_id)
        .group_by(Document.lifecycle_status)
    ).all()
    by_status = {st: 0 for st in DocumentLifecycleStatus}
    for st, cnt in status_rows:
        by_status[st] = int(cnt)

    pending_approvals = int(
        db.execute(
            select(func.count(Approval.id)).where(
                Approval.company_id == company_id,
                Approval.approval_status == ApprovalStatus.PENDING,
                Approval.invalidated_at.is_(None),
            )
        ).scalar_one()
    )
    deliveries = int(
        db.execute(
            select(func.count(Delivery.id)).where(
                Delivery.company_id == company_id,
                Delivery.delivery_status == DeliveryStatus.EXPORTED,
            )
        ).scalar_one()
    )
    active_mappings = int(
        db.execute(
            select(func.count(LearnedMapping.id)).where(
                LearnedMapping.company_id == company_id,
                LearnedMapping.is_active.is_(True),
            )
        ).scalar_one()
    )

    return {
        "total_documents": sum(by_status.values()),
        "uploaded_documents": by_status[DocumentLifecycleStatus.UPLOADED],
        "processing_documents": by_status[DocumentLifecycleStatus.PROCESSING],
        "needs_review_documents": by_status[DocumentLifecycleStatus.NEEDS_REVIEW],
        "validated_documents": by_status[DocumentLifecycleStatus.VALIDATED],
        "pending_approvals": pending_approvals,
        "approved_documents": by_status[DocumentLifecycleStatus.APPROVED],
        "exported_documents": by_status[DocumentLifecycleStatus.EXPORTED],
        "failed_documents": by_status[DocumentLifecycleStatus.FAILED],
        "deliveries": deliveries,
        "learned_mappings": active_mappings,
        "awaiting_approval_documents": by_status[DocumentLifecycleStatus.AWAITING_APPROVAL],
    }


def compute_dashboard_payload(db: Session, company_id: str, days: int = 14) -> dict:
    """Compute complete backend-driven dashboard analytics using exact integer paise."""
    bounded_days = max(1, min(90, int(days)))
    now = utc_now()
    summary = compute_workspace_summary(db, company_id)

    lifecycle_distribution = [
        {"status": "uploaded", "count": summary["uploaded_documents"]},
        {"status": "processing", "count": summary["processing_documents"]},
        {"status": "needs_review", "count": summary["needs_review_documents"]},
        {"status": "validated", "count": summary["validated_documents"]},
        {"status": "awaiting_approval", "count": summary["awaiting_approval_documents"]},
        {"status": "approved", "count": summary["approved_documents"]},
        {"status": "exported", "count": summary["exported_documents"]},
        {"status": "failed", "count": summary["failed_documents"]},
    ]

    # Current document financial aggregates (strictly current revisions only — never superseded!)
    current_docs = db.execute(
        select(Document, DocumentRevision)
        .outerjoin(
            DocumentRevision,
            (DocumentRevision.document_id == Document.id)
            & (DocumentRevision.revision_number == Document.current_revision),
        )
        .where(Document.company_id == company_id)
    ).all()

    validated_paise = 0
    approved_unexported_paise = 0
    exported_current_paise = 0
    invoice_exported_current_paise = 0
    receipt_exported_current_paise = 0

    for doc, rev in current_docs:
        amt = int(rev.grand_total_paise) if (rev is not None and rev.grand_total_paise is not None) else 0
        if doc.lifecycle_status == DocumentLifecycleStatus.VALIDATED:
            validated_paise += amt
        elif doc.lifecycle_status == DocumentLifecycleStatus.APPROVED:
            approved_unexported_paise += amt
        elif doc.lifecycle_status == DocumentLifecycleStatus.EXPORTED:
            exported_current_paise += amt
            if doc.document_type == DocumentType.INVOICE:
                invoice_exported_current_paise += amt
            elif doc.document_type == DocumentType.RECEIPT:
                receipt_exported_current_paise += amt

    # Historical successful deliveries total (explicitly distinct from current exported docs)
    historical_delivered_paise = int(
        db.execute(
            select(func.coalesce(func.sum(Delivery.exported_amount_paise), 0)).where(
                Delivery.company_id == company_id,
                Delivery.delivery_status == DeliveryStatus.EXPORTED,
            )
        ).scalar_one()
    )

    financial_summary = {
        "currency": "INR",
        "validated_paise": validated_paise,
        "approved_unexported_paise": approved_unexported_paise,
        "exported_current_paise": exported_current_paise,
        "invoice_exported_current_paise": invoice_exported_current_paise,
        "receipt_exported_current_paise": receipt_exported_current_paise,
        "historical_delivered_paise": historical_delivered_paise,
    }

    # Actionable needs-attention records (deduplicated per document, deterministic priority)
    priority_map = {
        DocumentLifecycleStatus.FAILED: (1, "Processing failed", None),
        DocumentLifecycleStatus.NEEDS_REVIEW: (2, "Review or validation required", None),
        DocumentLifecycleStatus.AWAITING_APPROVAL: (3, "Awaiting human approval", "/workspace/approvals"),
    }
    attention_candidates = []
    for doc, rev in current_docs:
        if doc.lifecycle_status in priority_map:
            prio, reason, fixed_route = priority_map[doc.lifecycle_status]
            attention_candidates.append(
                (
                    prio,
                    doc.updated_at,
                    {
                        "document_id": doc.id,
                        "document_ref": doc.document_ref,
                        "supplier_name": rev.supplier_name if rev else None,
                        "lifecycle_status": doc.lifecycle_status.value,
                        "reason": reason,
                        "timestamp": doc.updated_at.isoformat(),
                        "route": fixed_route or f"/workspace/documents/{doc.id}",
                    },
                )
            )
    attention_candidates.sort(key=lambda x: (x[0], -x[1].timestamp()))
    needs_attention = [item[2] for item in attention_candidates[:10]]

    # Recent documents (strictly ordered by created_at DESC, id DESC)
    recent_rows = db.execute(
        select(Document, DocumentRevision)
        .outerjoin(
            DocumentRevision,
            (DocumentRevision.document_id == Document.id)
            & (DocumentRevision.revision_number == Document.current_revision),
        )
        .where(Document.company_id == company_id)
        .order_by(Document.created_at.desc(), Document.id.desc())
        .limit(5)
    ).all()
    recent_documents = [
        {
            "id": doc.id,
            "document_ref": doc.document_ref,
            "original_filename": doc.original_filename,
            "document_type": doc.document_type.value,
            "supplier_name": rev.supplier_name if rev else None,
            "current_revision": doc.current_revision,
            "lifecycle_status": doc.lifecycle_status.value,
            "grand_total_paise": rev.grand_total_paise if rev else None,
            "created_at": doc.created_at.isoformat(),
            "route": f"/workspace/documents/{doc.id}",
        }
        for doc, rev in recent_rows
    ]

    # Activity series derived strictly from real UTC audit events
    start_date = (now - timedelta(days=bounded_days - 1)).date()
    start_dt = datetime(start_date.year, start_date.month, start_date.day, tzinfo=timezone.utc)
    buckets: dict[str, dict[str, int]] = {}
    for offset in range(bounded_days):
        day = start_date + timedelta(days=offset)
        buckets[day.isoformat()] = {
            "uploaded": 0,
            "validated": 0,
            "approved": 0,
            "exported": 0,
        }

    ev_rows = db.execute(
        select(AuditEvent.action, AuditEvent.created_at).where(
            AuditEvent.company_id == company_id,
            AuditEvent.created_at >= start_dt,
            AuditEvent.action.in_(
                (
                    "document.uploaded",
                    "document.validation.passed",
                    "document.validation.passed_with_warnings",
                    "approval.approved",
                    "delivery.exported",
                )
            ),
        )
    ).all()
    for action, created_at in ev_rows:
        key = created_at.astimezone(timezone.utc).date().isoformat()
        if key not in buckets:
            continue
        if action == "document.uploaded":
            buckets[key]["uploaded"] += 1
        elif action in ("document.validation.passed", "document.validation.passed_with_warnings"):
            buckets[key]["validated"] += 1
        elif action == "approval.approved":
            buckets[key]["approved"] += 1
        elif action == "delivery.exported":
            buckets[key]["exported"] += 1

    activity_series = [{"date": k, **v} for k, v in sorted(buckets.items())]

    return {
        "summary": {k: v for k, v in summary.items() if k != "awaiting_approval_documents"},
        "lifecycle_distribution": lifecycle_distribution,
        "financial_summary": financial_summary,
        "needs_attention": needs_attention,
        "recent_documents": recent_documents,
        "activity_series": activity_series,
        "available_processing_metrics": None,
        "generated_at": now.isoformat(),
    }
