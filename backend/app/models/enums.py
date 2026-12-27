from __future__ import annotations

from enum import Enum


class StrEnum(str, Enum):
    """Python 3.11 compatible string enum base."""


class DocumentLifecycleStatus(StrEnum):
    UPLOADED = "uploaded"
    PROCESSING = "processing"
    NEEDS_REVIEW = "needs_review"
    VALIDATED = "validated"
    AWAITING_APPROVAL = "awaiting_approval"
    APPROVED = "approved"
    EXPORTED = "exported"
    FAILED = "failed"


class DocumentType(StrEnum):
    INVOICE = "invoice"
    RECEIPT = "receipt"
    UNKNOWN = "unknown"


class ApprovalStatus(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    RETURNED = "returned"
    INVALIDATED = "invalidated"


class DeliveryDestination(StrEnum):
    CSV = "csv"


class DeliveryStatus(StrEnum):
    PENDING = "pending"
    PROCESSING = "processing"
    EXPORTED = "exported"
    FAILED = "failed"


class MappingType(StrEnum):
    VENDOR = "vendor"
    STOCK_ITEM = "stock_item"


class ValidationSeverity(StrEnum):
    INFO = "info"
    WARNING = "warning"
    ERROR = "error"


class ValidationOutcome(StrEnum):
    PASS = "pass"
    FAIL = "fail"
    WARNING = "warning"


class AuditOutcome(StrEnum):
    SUCCESS = "success"
    ATTENTION = "attention"
    BLOCKED = "blocked"
    FAILED = "failed"
