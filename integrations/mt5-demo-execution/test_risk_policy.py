import hashlib
import json
import unittest
from decimal import Decimal as D

from risk_policy import (
    DemoRiskPolicy, EntryCandidate, RiskInputRejected, RiskSnapshot,
    evaluate_entry_risk, policy_missing_fields,
)


def complete_policy():
    return DemoRiskPolicy(
        allowed_symbols=("XAUUSDm",),
        allowed_sessions=("LONDON", "NEW_YORK"),
        max_snapshot_age_seconds=5,
        max_quote_age_seconds=2,
        max_spread_points=D("35"),
        max_slippage_points=D("20"),
        min_stop_distance=D("0.50"),
        min_free_margin_pct=D("100"),
        cooldown_seconds=30,
        partial_fill_policy="reconcile_only_no_retry",
    )


def snapshot(**changes):
    values = dict(
        snapshot_id="snapshot-001",
        baseline_id="broker-day-2026-12-01",
        account_login=12345678,
        account_server="Exness-MT5Trial9",
        environment="demo",
        currency_basis="USD",
        source="mt5_authenticated_bridge",
        read_only=True,
        captured_at_epoch=1000,
        broker_day_start_equity_usd=D("10000"),
        current_equity_usd=D("10000"),
        daily_realized_pnl_usd=D("0"),
        floating_pnl_usd=D("0"),
        commission_usd=D("0"),
        swap_usd=D("0"),
        open_position_risk_usd=(D("200"),),
        pending_entry_risk_usd=(D("100"),),
        open_positions_count=1,
        pending_entry_orders_count=1,
        last_entry_at_epoch=900,
    )
    values.update(changes)
    return RiskSnapshot(**values)


def candidate(**changes):
    values = dict(
        idempotency_key="nova-demo-entry-0001",
        request_hash="a" * 64,
        symbol="XAUUSDm",
        session="LONDON",
        proposed_trade_risk_usd=D("50"),
        quote_age_seconds=1,
        spread_points=D("20"),
        expected_slippage_points=D("10"),
        stop_distance=D("1.00"),
        free_margin_pct=D("250"),
        has_stop_loss=True,
        has_take_profit=True,
    )
    values.update(changes)
    canonical = {
        "idempotency_key": values["idempotency_key"],
        "symbol": values["symbol"],
        "session": values["session"],
        "proposed_trade_risk_usd": str(values["proposed_trade_risk_usd"]),
        "quote_age_seconds": values["quote_age_seconds"],
        "spread_points": str(values["spread_points"]),
        "expected_slippage_points": str(values["expected_slippage_points"]),
        "stop_distance": str(values["stop_distance"]),
        "free_margin_pct": str(values["free_margin_pct"]),
        "has_stop_loss": values["has_stop_loss"],
        "has_take_profit": values["has_take_profit"],
    }
    values["request_hash"] = hashlib.sha256(json.dumps(
        canonical, sort_keys=True, separators=(",", ":"), ensure_ascii=True, allow_nan=False
    ).encode("utf-8")).hexdigest()
    return EntryCandidate(**values)


class DemoRiskPolicyTests(unittest.TestCase):
    def test_default_policy_is_blocked_until_unconfirmed_limits_are_set(self):
        self.assertIn("allowed_symbols", policy_missing_fields(DemoRiskPolicy()))
        with self.assertRaisesRegex(RiskInputRejected, "policy_incomplete"):
            evaluate_entry_risk(snapshot(), candidate(), DemoRiskPolicy(),
                                now_epoch=1000, expected_login=12345678,
                                expected_server="Exness-MT5Trial9")

    def test_owner_confirmed_risk_limits_cannot_be_overridden(self):
        altered = DemoRiskPolicy(
            per_trade_risk_pct=D("2.0"),
            allowed_symbols=("XAUUSDm",),
            allowed_sessions=("LONDON",),
            max_snapshot_age_seconds=5,
            max_quote_age_seconds=2,
            max_spread_points=D("35"),
            max_slippage_points=D("20"),
            min_stop_distance=D("0.50"),
            min_free_margin_pct=D("100"),
            cooldown_seconds=30,
            partial_fill_policy="reconcile_only_no_retry",
        )
        with self.assertRaisesRegex(RiskInputRejected, "policy_incomplete:per_trade_risk_pct"):
            evaluate_entry_risk(snapshot(), candidate(), altered,
                                now_epoch=1000, expected_login=12345678,
                                expected_server="Exness-MT5Trial9")

    def test_accepts_only_complete_policy_and_valid_demo_snapshot(self):
        result = evaluate_entry_risk(snapshot(), candidate(), complete_policy(),
                                     now_epoch=1000, expected_login=12345678,
                                     expected_server="Exness-MT5Trial9")
        self.assertTrue(result.approved)
        self.assertEqual(result.proposed_trade_risk_pct, D("0.5"))
        self.assertEqual(result.projected_aggregate_open_risk_pct, D("3.5"))
        self.assertEqual(result.projected_open_orders_and_positions, 3)
        self.assertEqual(result.decision_scope, "calculation_only_not_execution_authorization")

    def test_daily_loss_includes_realized_floating_commission_and_swap(self):
        s = snapshot(
            current_equity_usd=D("9000"),
            daily_realized_pnl_usd=D("-700"),
            floating_pnl_usd=D("-250"),
            commission_usd=D("-25"),
            swap_usd=D("-25"),
        )
        result = evaluate_entry_risk(s, candidate(), complete_policy(),
                                     now_epoch=1000, expected_login=12345678,
                                     expected_server="Exness-MT5Trial9")
        self.assertFalse(result.approved)
        self.assertIn("daily_loss_entry_lock", result.reasons)
        self.assertEqual(result.daily_loss_pct, D("10"))

    def test_daily_pnl_must_reconcile_to_broker_equity(self):
        s = snapshot(
            current_equity_usd=D("8999"),
            daily_realized_pnl_usd=D("-700"),
            floating_pnl_usd=D("-250"),
            commission_usd=D("-25"),
            swap_usd=D("-25"),
        )
        with self.assertRaisesRegex(RiskInputRejected, "daily_pnl_equity_reconciliation_mismatch"):
            evaluate_entry_risk(s, candidate(), complete_policy(),
                                now_epoch=1000, expected_login=12345678,
                                expected_server="Exness-MT5Trial9")

    def test_per_trade_and_aggregate_risk_limits(self):
        too_large = candidate(proposed_trade_risk_usd=D("700"))
        result = evaluate_entry_risk(snapshot(), too_large, complete_policy(),
                                     now_epoch=1000, expected_login=12345678,
                                     expected_server="Exness-MT5Trial9")
        self.assertIn("per_trade_risk_limit", result.reasons)
        self.assertIn("aggregate_open_risk_limit", result.reasons)

    def test_combined_positions_and_pending_orders_limit(self):
        s = snapshot(open_position_risk_usd=tuple(D("10") for _ in range(4)),
                     pending_entry_risk_usd=tuple(D("10") for _ in range(1)),
                     open_positions_count=4, pending_entry_orders_count=1)
        result = evaluate_entry_risk(s, candidate(), complete_policy(),
                                     now_epoch=1000, expected_login=12345678,
                                     expected_server="Exness-MT5Trial9")
        self.assertIn("max_open_orders_and_positions", result.reasons)

    def test_stale_snapshot_and_wrong_identity_fail_closed(self):
        with self.assertRaisesRegex(RiskInputRejected, "snapshot_stale"):
            evaluate_entry_risk(snapshot(captured_at_epoch=900), candidate(),
                                complete_policy(), now_epoch=1000,
                                expected_login=12345678, expected_server="Exness-MT5Trial9")
        with self.assertRaisesRegex(RiskInputRejected, "identity_mismatch"):
            evaluate_entry_risk(snapshot(account_login=999), candidate(),
                                complete_policy(), now_epoch=1000,
                                expected_login=12345678, expected_server="Exness-MT5Trial9")

    def test_live_or_non_usd_or_untrusted_snapshot_rejected(self):
        for changes, message in (
            ({"environment": "live"}, "read_only_demo"),
            ({"currency_basis": "USC"}, "usd_normalized"),
            ({"source": "client_payload"}, "usd_normalized"),
        ):
            with self.subTest(changes=changes):
                with self.assertRaisesRegex(RiskInputRejected, message):
                    evaluate_entry_risk(snapshot(**changes), candidate(),
                                        complete_policy(), now_epoch=1000,
                                        expected_login=12345678, expected_server="Exness-MT5Trial9")

    def test_binary_floats_are_rejected(self):
        with self.assertRaisesRegex(RiskInputRejected, "proposed_trade_risk_must_be_finite_decimal"):
            evaluate_entry_risk(snapshot(), candidate(proposed_trade_risk_usd=0.5),
                                complete_policy(), now_epoch=1000,
                                expected_login=12345678, expected_server="Exness-MT5Trial9")

    def test_quote_spread_slippage_margin_and_protective_stops_are_gated(self):
        result = evaluate_entry_risk(
            snapshot(),
            candidate(quote_age_seconds=3, spread_points=D("50"),
                      expected_slippage_points=D("30"), free_margin_pct=D("50"),
                      has_stop_loss=False),
            complete_policy(), now_epoch=1000, expected_login=12345678,
            expected_server="Exness-MT5Trial9",
        )
        self.assertFalse(result.approved)
        self.assertIn("market_quote_stale_or_future_dated", result.reasons)
        self.assertIn("spread_limit", result.reasons)
        self.assertIn("slippage_limit", result.reasons)
        self.assertIn("free_margin_floor", result.reasons)
        self.assertIn("protective_sl_tp_required", result.reasons)

    def test_cooldown_is_enforced(self):
        result = evaluate_entry_risk(snapshot(last_entry_at_epoch=990), candidate(),
                                     complete_policy(), now_epoch=1000,
                                     expected_login=12345678, expected_server="Exness-MT5Trial9")
        self.assertIn("entry_cooldown", result.reasons)


if __name__ == "__main__":
    unittest.main()
