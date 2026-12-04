"""Purpose-specific provider-license gate for research data.

This module performs no network calls and contains no provider credentials.
Callers must populate approvals from reviewed, source-specific license evidence.
Unknown rights are denied by default.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from enum import StrEnum
from typing import FrozenSet


class DataUsePurpose(StrEnum):
    RESEARCH_INTERNAL = "research_internal"
    MODEL_TRAIN = "model_train"
    MODEL_EVALUATE = "model_evaluate"
    CUSTOMER_DISPLAY = "customer_display"
    REDISTRIBUTION = "redistribution"


class ApprovalStatus(StrEnum):
    DISCOVERED = "discovered"
    TERMS_REVIEW = "terms_review"
    APPROVED = "approved"
    BLOCKED = "blocked"
    EXPIRED = "expired"
    REVOKED = "revoked"


@dataclass(frozen=True)
class ProviderApproval:
    provider_id: str
    dataset_id: str
    status: ApprovalStatus
    allowed_purposes: FrozenSet[DataUsePurpose]
    license_url: str
    reviewed_at: datetime
    expires_at: datetime | None = None
    attribution_required: bool = False
    attribution_notice: str | None = None
    max_retention_days: int | None = None


@dataclass(frozen=True)
class AuthorizationDecision:
    allowed: bool
    reason: str
    provider_id: str
    dataset_id: str
    purpose: DataUsePurpose


def _is_aware(value: datetime) -> bool:
    return value.tzinfo is not None and value.utcoffset() is not None


def authorize_data_use(
    approval: ProviderApproval,
    purpose: DataUsePurpose,
    *,
    now: datetime | None = None,
) -> AuthorizationDecision:
    """Fail closed unless the exact purpose has a current, explicit approval."""
    current = now or datetime.now(timezone.utc)

    def deny(reason: str) -> AuthorizationDecision:
        return AuthorizationDecision(
            allowed=False,
            reason=reason,
            provider_id=approval.provider_id,
            dataset_id=approval.dataset_id,
            purpose=purpose,
        )

    if not approval.provider_id.strip() or not approval.dataset_id.strip():
        return deny("provider_id and dataset_id are required")
    if not approval.license_url.strip():
        return deny("license evidence URL is required")
    if not _is_aware(approval.reviewed_at) or not _is_aware(current):
        return deny("reviewed_at and now must be timezone-aware")
    if approval.expires_at is not None and not _is_aware(approval.expires_at):
        return deny("expires_at must be timezone-aware")
    if approval.status is not ApprovalStatus.APPROVED:
        return deny(f"provider approval status is {approval.status.value}, not approved")
    if approval.expires_at is not None and current >= approval.expires_at:
        return deny("provider approval has expired")
    if approval.reviewed_at > current:
        return deny("provider approval review timestamp is in the future")
    if purpose not in approval.allowed_purposes:
        return deny(f"license does not explicitly allow purpose: {purpose.value}")
    if approval.attribution_required and not (approval.attribution_notice or "").strip():
        return deny("required attribution notice is missing")

    return AuthorizationDecision(
        allowed=True,
        reason="explicit current purpose-specific approval",
        provider_id=approval.provider_id,
        dataset_id=approval.dataset_id,
        purpose=purpose,
    )
