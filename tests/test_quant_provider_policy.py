from datetime import datetime, timedelta, timezone
import unittest

from workers.quant_engine.provider_policy import (
    ApprovalStatus,
    DataUsePurpose,
    ProviderApproval,
    authorize_data_use,
)


NOW = datetime(2026, 12, 5, 0, 0, tzinfo=timezone.utc)


def approval(**overrides):
    values = {
        "provider_id": "example-open-data",
        "dataset_id": "macro-series-001",
        "status": ApprovalStatus.APPROVED,
        "allowed_purposes": frozenset({DataUsePurpose.RESEARCH_INTERNAL}),
        "license_url": "https://example.org/license",
        "reviewed_at": NOW - timedelta(days=1),
    }
    values.update(overrides)
    return ProviderApproval(**values)


class ProviderPolicyTests(unittest.TestCase):
    def test_explicit_purpose_is_allowed(self):
        decision = authorize_data_use(
            approval(), DataUsePurpose.RESEARCH_INTERNAL, now=NOW
        )
        self.assertTrue(decision.allowed)
        self.assertEqual(decision.reason, "explicit current purpose-specific approval")

    def test_unknown_or_missing_purpose_is_denied(self):
        decision = authorize_data_use(
            approval(allowed_purposes=frozenset()),
            DataUsePurpose.MODEL_TRAIN,
            now=NOW,
        )
        self.assertFalse(decision.allowed)
        self.assertIn("does not explicitly allow", decision.reason)

    def test_fmp_basic_personal_fixture_is_denied_for_org_and_ml(self):
        personal_plan = approval(
            provider_id="fmp",
            dataset_id="basic-personal-plan",
            status=ApprovalStatus.BLOCKED,
            allowed_purposes=frozenset(),
            license_url="https://site.financialmodelingprep.com/terms-of-service",
        )
        for purpose in (
            DataUsePurpose.RESEARCH_INTERNAL,
            DataUsePurpose.MODEL_TRAIN,
            DataUsePurpose.MODEL_EVALUATE,
            DataUsePurpose.CUSTOMER_DISPLAY,
        ):
            with self.subTest(purpose=purpose):
                decision = authorize_data_use(personal_plan, purpose, now=NOW)
                self.assertFalse(decision.allowed)

    def test_expired_approval_is_denied(self):
        decision = authorize_data_use(
            approval(expires_at=NOW),
            DataUsePurpose.RESEARCH_INTERNAL,
            now=NOW,
        )
        self.assertFalse(decision.allowed)
        self.assertEqual(decision.reason, "provider approval has expired")

    def test_future_review_timestamp_is_denied(self):
        decision = authorize_data_use(
            approval(reviewed_at=NOW + timedelta(minutes=1)),
            DataUsePurpose.RESEARCH_INTERNAL,
            now=NOW,
        )
        self.assertFalse(decision.allowed)
        self.assertEqual(decision.reason, "provider approval review timestamp is in the future")

    def test_naive_review_timestamp_is_denied(self):
        decision = authorize_data_use(
            approval(reviewed_at=datetime(2026, 12, 4)),
            DataUsePurpose.RESEARCH_INTERNAL,
            now=NOW,
        )
        self.assertFalse(decision.allowed)
        self.assertIn("timezone-aware", decision.reason)

    def test_attribution_requirement_is_enforced(self):
        decision = authorize_data_use(
            approval(attribution_required=True, attribution_notice=None),
            DataUsePurpose.RESEARCH_INTERNAL,
            now=NOW,
        )
        self.assertFalse(decision.allowed)
        self.assertEqual(decision.reason, "required attribution notice is missing")

    def test_attribution_notice_allows_approved_purpose(self):
        decision = authorize_data_use(
            approval(
                attribution_required=True,
                attribution_notice="Source: Example Open Data",
            ),
            DataUsePurpose.RESEARCH_INTERNAL,
            now=NOW,
        )
        self.assertTrue(decision.allowed)

    def test_non_approved_status_fails_closed(self):
        for status in (
            ApprovalStatus.DISCOVERED,
            ApprovalStatus.TERMS_REVIEW,
            ApprovalStatus.BLOCKED,
            ApprovalStatus.EXPIRED,
            ApprovalStatus.REVOKED,
        ):
            with self.subTest(status=status):
                decision = authorize_data_use(
                    approval(status=status),
                    DataUsePurpose.RESEARCH_INTERNAL,
                    now=NOW,
                )
                self.assertFalse(decision.allowed)

    def test_missing_license_evidence_is_denied(self):
        decision = authorize_data_use(
            approval(license_url=" "),
            DataUsePurpose.RESEARCH_INTERNAL,
            now=NOW,
        )
        self.assertFalse(decision.allowed)
        self.assertEqual(decision.reason, "license evidence URL is required")


if __name__ == "__main__":
    unittest.main()
