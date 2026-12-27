from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_company, get_current_user, get_db, verify_same_origin
from app.core.config import BACKEND_ROOT
from app.db.base import utc_now
from app.models import AuditOutcome, Company, User
from app.services.auth import record_audit_event

router = APIRouter(tags=["evaluation"])

DATASET_DIR: Path = BACKEND_ROOT / "demo"
MANIFEST_PATH: Path = DATASET_DIR / "manifest.json"
DOCS_DIR: Path = DATASET_DIR / "documents"
FIXTURES_DIR: Path = DATASET_DIR / "fixtures"


def _load_manifest() -> dict:
    if not MANIFEST_PATH.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Demonstration dataset manifest not found.",
        )
    return json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))


def _summarize_dataset(manifest: dict) -> dict:
    samples = manifest.get("samples", [])
    invoice_count = sum(1 for s in samples if s.get("document_type") == "invoice")
    receipt_count = sum(1 for s in samples if s.get("document_type") == "receipt")
    pdf_count = sum(1 for s in samples if s.get("mime_type") == "application/pdf")
    jpeg_count = sum(1 for s in samples if s.get("mime_type") == "image/jpeg")
    discrepancy_count = 0
    for s in samples:
        fp = DATASET_DIR / s.get("fixture_path", "")
        if fp.is_file():
            fx = json.loads(fp.read_text(encoding="utf-8"))
            gt = fx.get("ground_truth", {}).get("grand_total_paise")
            ex = fx.get("extracted_result", {}).get("grand_total_paise")
            if gt is not None and ex is not None and gt != ex:
                discrepancy_count += 1
    return {
        "dataset_version": str(manifest.get("manifest_version", manifest.get("dataset_version", "1"))),
        "extraction_mode": "simulated",
        "total_samples": len(samples),
        "invoice_count": invoice_count,
        "receipt_count": receipt_count,
        "pdf_count": pdf_count,
        "jpeg_count": jpeg_count,
        "intentional_discrepancy_count": discrepancy_count,
        "ai_metrics": {
            "ocr_accuracy": None,
            "field_precision": None,
            "field_recall": None,
            "inference_latency_ms": None,
            "classification_accuracy": None,
            "processing_cost": None,
        },
        "note": "Deterministic fixture checks verify prototype integrity only — not real OCR or AI accuracy.",
    }


@router.get("/evaluation/dataset")
def get_evaluation_dataset(
    _company: Company = Depends(get_current_company),
) -> dict:
    manifest = _load_manifest()
    return _summarize_dataset(manifest)


@router.post(
    "/evaluation/verify",
    dependencies=[Depends(verify_same_origin)],
)
def run_prototype_verification(
    request: Request,
    company: Company = Depends(get_current_company),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Execute read-only deterministic verification of the demo dataset & mock provider.

    Never creates operational documents, revisions, approvals, deliveries, or mappings.
    """
    started = utc_now()
    t0 = time.perf_counter()
    manifest = _load_manifest()
    samples = manifest.get("samples", [])
    checks: list[dict] = []

    def _record(name: str, passed: bool, detail: str) -> None:
        checks.append({"check": name, "passed": bool(passed), "detail": detail})

    # 1. Sample count & manifest integrity
    _record(
        "manifest_sample_count",
        len(samples) == 4,
        f"Found {len(samples)} sample entries in manifest.",
    )

    total_gt_paise = 0
    seen_sha: set[str] = set()
    discrepancy_preserved = False

    for sample in samples:
        rel_doc = sample.get("document_path", "")
        fname = Path(rel_doc).name or sample.get("sample_id", "")
        expected_sha = sample.get("sha256", "")
        doc_path = DATASET_DIR / rel_doc
        if not doc_path.is_file():
            _record(f"sha256:{fname}", False, "Sample file missing.")
            continue
        actual_bytes = doc_path.read_bytes()
        actual_sha = hashlib.sha256(actual_bytes).hexdigest()
        _record(
            f"sha256:{fname}",
            actual_sha == expected_sha,
            "SHA-256 matches manifest." if actual_sha == expected_sha else "SHA-256 mismatch.",
        )
        seen_sha.add(actual_sha)

        rel_fixture = sample.get("fixture_path", "")
        fixture_path = DATASET_DIR / rel_fixture if rel_fixture else FIXTURES_DIR / f"{sample.get('sample_id', '')}.json"
        if fixture_path.is_file():
            fx = json.loads(fixture_path.read_text(encoding="utf-8"))
            gt = fx.get("ground_truth", {})
            ex = fx.get("extracted_result", {})
            gt_total = gt.get("grand_total_paise")
            ex_total = ex.get("grand_total_paise")
            if isinstance(gt_total, int):
                total_gt_paise += gt_total
            if sample.get("sample_id") == "abc_invoice_001":
                discrepancy_preserved = (gt_total == 1_180_000 and ex_total == 1_130_000)
                _record(
                    "intentional_discrepancy:abc_invoice_001",
                    discrepancy_preserved,
                    f"ground_truth={gt_total} paise, extracted={ex_total} paise (delta={(gt_total or 0) - (ex_total or 0)} paise).",
                )
        else:
            _record(f"fixture:{fname}", False, "Fixture JSON missing.")

    _record(
        "unique_sample_hashes",
        len(seen_sha) == len(samples) and len(seen_sha) > 0,
        f"{len(seen_sha)} unique SHA-256 hashes across {len(samples)} samples.",
    )
    _record(
        "combined_ground_truth_total",
        total_gt_paise == 2_269_000,
        f"Combined ground-truth total = {total_gt_paise} paise (expected 2269000 paise).",
    )

    # Check unknown document behavior via provider registry (read-only)
    provider = getattr(request.app.state, "extraction_provider", None)
    if provider is not None:
        try:
            unknown_res = provider.extract(
                b"%PDF-1.4\n%unknown-verification-bytes",
                filename="unknown_test.pdf",
                mime_type="application/pdf",
            )
            outcome_val = getattr(unknown_res, "outcome", None)
            outcome_str = outcome_val.value if hasattr(outcome_val, "value") else str(outcome_val)
            _record(
                "unknown_document_manual_required",
                outcome_str == "manual_entry_required",
                f"Unknown bytes outcome={outcome_str}.",
            )
        except Exception as exc:
            _record("unknown_document_manual_required", False, f"Provider error: {type(exc).__name__}")

    elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
    passed_count = sum(1 for c in checks if c["passed"])
    failed_count = len(checks) - passed_count
    overall = "passed" if failed_count == 0 else "failed"
    finished = utc_now()

    record_audit_event(
        db,
        company_id=company.id,
        actor_user_id=user.id,
        action="evaluation.verification.completed",
        entity_type="evaluation",
        entity_id=None,
        outcome=AuditOutcome.SUCCESS if failed_count == 0 else AuditOutcome.ATTENTION,
        metadata={
            "mode": "prototype_deterministic_verification",
            "passed_count": passed_count,
            "failed_count": failed_count,
            "elapsed_ms": elapsed_ms,
        },
    )
    db.commit()

    return {
        "verification_mode": "prototype_deterministic_verification",
        "overall_result": overall,
        "started_at": started.isoformat(),
        "completed_at": finished.isoformat(),
        "duration_ms": elapsed_ms,
        "passed_count": passed_count,
        "failed_count": failed_count,
        "checks": checks,
        "ai_metrics": _summarize_dataset(manifest)["ai_metrics"],
        "note": "Prototype dataset checks only — does NOT measure real OCR or AI extraction accuracy.",
    }
