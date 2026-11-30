"""Pure, fail-closed Exness Demo entry-risk contract.

This module performs calculations only. It has no MT5 import, network access,
database access, order dispatch, or authority to enable execution.
All money inputs must already be normalized to USD by a separately verified
broker-currency normalization layer. daily_realized_pnl_usd must exclude commission
and swap because those are supplied as separate, non-overlapping components.
"""
from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal
import hashlib
import json
import re
from typing import Optional, Tuple


class RiskInputRejected(ValueError):
    """Risk evidence or policy is invalid or incomplete."""


@dataclass(frozen=True)
class DemoRiskPolicy:
    version: str = "NOVA-DEMO-RISK-1"
    per_trade_risk_pct: Decimal = Decimal("1.0")
    daily_loss_limit_pct: Decimal = Decimal("10.0")
    aggregate_open_risk_pct: Decimal = Decimal("9.0")
    max_open_orders_and_positions: int = 5
    allowed_symbols: Optional[Tuple[str, ...]] = None
    allowed_sessions: Optional[Tuple[str, ...]] = None
    max_snapshot_age_seconds: Optional[int] = None
    max_quote_age_seconds: Optional[int] = None
    max_spread_points: Optional[Decimal] = None
    max_slippage_points: Optional[Decimal] = None
    min_stop_distance: Optional[Decimal] = None
    min_free_margin_pct: Optional[Decimal] = None
    cooldown_seconds: Optional[int] = None
    partial_fill_policy: Optional[str] = None


@dataclass(frozen=True)
class RiskSnapshot:
    snapshot_id: str
    baseline_id: str
    account_login: int
    account_server: str
    environment: str
    currency_basis: str
    source: str
    read_only: bool
    captured_at_epoch: int
    broker_day_start_equity_usd: Decimal
    current_equity_usd: Decimal
    daily_realized_pnl_usd: Decimal
    floating_pnl_usd: Decimal
    commission_usd: Decimal
    swap_usd: Decimal
    open_position_risk_usd: Tuple[Decimal, ...]
    pending_entry_risk_usd: Tuple[Decimal, ...]
    open_positions_count: int
    pending_entry_orders_count: int
    last_entry_at_epoch: Optional[int] = None


@dataclass(frozen=True)
class EntryCandidate:
    idempotency_key: str
    request_hash: str
    symbol: str
    session: str
    proposed_trade_risk_usd: Decimal
    quote_age_seconds: int
    spread_points: Decimal
    expected_slippage_points: Decimal
    stop_distance: Decimal
    free_margin_pct: Decimal
    has_stop_loss: bool
    has_take_profit: bool


@dataclass(frozen=True)
class RiskDecision:
    approved: bool
    reasons: Tuple[str, ...]
    daily_loss_pct: Decimal
    proposed_trade_risk_pct: Decimal
    projected_aggregate_open_risk_pct: Decimal
    projected_open_orders_and_positions: int
    policy_version: str
    snapshot_id: str
    decision_scope: str = "calculation_only_not_execution_authorization"


def policy_missing_fields(policy: DemoRiskPolicy) -> Tuple[str, ...]:
    # These four limits are owner-confirmed Demo invariants, not tunable inputs.
    fixed_limits = {
        "per_trade_risk_pct": Decimal("1.0"),
        "daily_loss_limit_pct": Decimal("10.0"),
        "aggregate_open_risk_pct": Decimal("9.0"),
        "max_open_orders_and_positions": 5,
    }
    required = (
        "allowed_symbols", "allowed_sessions", "max_snapshot_age_seconds",
        "max_quote_age_seconds", "max_spread_points", "max_slippage_points",
        "min_stop_distance", "min_free_margin_pct", "cooldown_seconds",
        "partial_fill_policy",
    )
    missing = [name for name in required if getattr(policy, name) is None]
    for name, expected in fixed_limits.items():
        if getattr(policy, name) != expected:
            missing.append(name)
    if policy.version != "NOVA-DEMO-RISK-1":
        missing.append("version")
    for name in ("allowed_symbols", "allowed_sessions"):
        value = getattr(policy, name)
        if value is not None and (
            not isinstance(value, tuple) or not value or
            any(not isinstance(item, str) or not item.strip() for item in value)
        ):
            missing.append(name)
    for name in ("max_snapshot_age_seconds", "max_quote_age_seconds", "cooldown_seconds"):
        value = getattr(policy, name)
        if value is not None and (type(value) is not int or value < 0):
            missing.append(name)
    for name in ("per_trade_risk_pct", "daily_loss_limit_pct", "aggregate_open_risk_pct"):
        value = getattr(policy, name)
        if not isinstance(value, Decimal) or not value.is_finite() or value <= 0 or value > 100:
            missing.append(name)
    for name in ("max_spread_points", "max_slippage_points", "min_stop_distance", "min_free_margin_pct"):
        value = getattr(policy, name)
        invalid = (
            not isinstance(value, Decimal) or not value.is_finite() or value < 0
        ) if value is not None else False
        if name == "min_stop_distance" and value is not None and isinstance(value, Decimal) and value <= 0:
            invalid = True
        if name == "min_free_margin_pct" and value is not None and isinstance(value, Decimal) and value > 100:
            invalid = True
        if invalid:
            missing.append(name)
    if type(policy.max_open_orders_and_positions) is not int or policy.max_open_orders_and_positions < 1:
        missing.append("max_open_orders_and_positions")
    if policy.partial_fill_policy is not None and policy.partial_fill_policy != "reconcile_only_no_retry":
        missing.append("partial_fill_policy")
    return tuple(dict.fromkeys(missing))


def _decimal(value: object, name: str, *, positive: bool = False, nonnegative: bool = False) -> Decimal:
    if not isinstance(value, Decimal) or not value.is_finite():
        raise RiskInputRejected(f"{name}_must_be_finite_decimal")
    if positive and value <= 0:
        raise RiskInputRejected(f"{name}_must_be_positive")
    if nonnegative and value < 0:
        raise RiskInputRejected(f"{name}_must_be_nonnegative")
    return value


def evaluate_entry_risk(
    snapshot: RiskSnapshot,
    candidate: EntryCandidate,
    policy: DemoRiskPolicy,
    *,
    now_epoch: int,
    expected_login: int,
    expected_server: str,
) -> RiskDecision:
    """Evaluate one proposed entry; never authorizes or submits a broker order."""
    missing = policy_missing_fields(policy)
    if missing:
        raise RiskInputRejected("policy_incomplete:" + ",".join(missing))
    if not isinstance(candidate.idempotency_key, str) or not re.fullmatch(r"[A-Za-z0-9._:-]{8,128}", candidate.idempotency_key):
        raise RiskInputRejected("invalid_idempotency_key")
    if not isinstance(candidate.request_hash, str) or not re.fullmatch(r"[a-f0-9]{64}", candidate.request_hash):
        raise RiskInputRejected("invalid_request_hash")
    if not isinstance(candidate.symbol, str) or not isinstance(candidate.session, str):
        raise RiskInputRejected("invalid_symbol_or_session")
    if type(candidate.has_stop_loss) is not bool or type(candidate.has_take_profit) is not bool:
        raise RiskInputRejected("invalid_protective_order_flags")
    if type(snapshot.account_login) is not int or snapshot.account_login <= 0:
        raise RiskInputRejected("invalid_account_login")
    if not isinstance(snapshot.account_server, str) or not snapshot.account_server.strip():
        raise RiskInputRejected("invalid_account_server")
    if snapshot.environment != "demo" or snapshot.read_only is not True:
        raise RiskInputRejected("verified_read_only_demo_snapshot_required")
    if snapshot.source != "mt5_authenticated_bridge" or snapshot.currency_basis != "USD":
        raise RiskInputRejected("authenticated_usd_normalized_snapshot_required")
    if snapshot.account_login != expected_login or snapshot.account_server.casefold() != expected_server.casefold():
        raise RiskInputRejected("account_identity_mismatch")
    if not snapshot.snapshot_id or not snapshot.baseline_id:
        raise RiskInputRejected("snapshot_and_broker_day_baseline_ids_required")
    if type(snapshot.captured_at_epoch) is not int or type(now_epoch) is not int:
        raise RiskInputRejected("invalid_snapshot_timestamp")
    if type(candidate.quote_age_seconds) is not int:
        raise RiskInputRejected("invalid_quote_age")
    age = now_epoch - snapshot.captured_at_epoch
    if age < 0 or age > policy.max_snapshot_age_seconds:
        raise RiskInputRejected("account_snapshot_stale_or_future_dated")
    if candidate.quote_age_seconds < 0 or candidate.quote_age_seconds > policy.max_quote_age_seconds:
        raise RiskInputRejected("market_quote_stale_or_future_dated")
    if candidate.symbol not in policy.allowed_symbols:
        raise RiskInputRejected("symbol_not_allowlisted")
    if candidate.session not in policy.allowed_sessions:
        raise RiskInputRejected("session_not_allowlisted")

    equity = _decimal(snapshot.current_equity_usd, "current_equity", positive=True)
    baseline = _decimal(snapshot.broker_day_start_equity_usd, "broker_day_start_equity", positive=True)
    realized = _decimal(snapshot.daily_realized_pnl_usd, "daily_realized_pnl")
    floating = _decimal(snapshot.floating_pnl_usd, "floating_pnl")
    commission = _decimal(snapshot.commission_usd, "commission")
    swap = _decimal(snapshot.swap_usd, "swap")
    proposed = _decimal(candidate.proposed_trade_risk_usd, "proposed_trade_risk", positive=True)
    spread = _decimal(candidate.spread_points, "spread_points", nonnegative=True)
    slippage = _decimal(candidate.expected_slippage_points, "expected_slippage_points", nonnegative=True)
    stop_distance = _decimal(candidate.stop_distance, "stop_distance", positive=True)
    free_margin = _decimal(candidate.free_margin_pct, "free_margin_pct", nonnegative=True)

    canonical_candidate = {
        "idempotency_key": candidate.idempotency_key,
        "symbol": candidate.symbol,
        "session": candidate.session,
        "proposed_trade_risk_usd": str(proposed),
        "quote_age_seconds": candidate.quote_age_seconds,
        "spread_points": str(spread),
        "expected_slippage_points": str(slippage),
        "stop_distance": str(stop_distance),
        "free_margin_pct": str(free_margin),
        "has_stop_loss": candidate.has_stop_loss,
        "has_take_profit": candidate.has_take_profit,
    }
    digest = hashlib.sha256(json.dumps(
        canonical_candidate, sort_keys=True, separators=(",", ":"), ensure_ascii=True, allow_nan=False
    ).encode("utf-8")).hexdigest()
    if not __import__("hmac").compare_digest(digest, candidate.request_hash):
        raise RiskInputRejected("candidate_request_hash_mismatch")

    open_risks = tuple(_decimal(v, "open_position_risk", nonnegative=True) for v in snapshot.open_position_risk_usd)
    pending_risks = tuple(_decimal(v, "pending_entry_risk", nonnegative=True) for v in snapshot.pending_entry_risk_usd)
    if type(snapshot.open_positions_count) is not int or snapshot.open_positions_count < 0:
        raise RiskInputRejected("invalid_open_positions_count")
    if type(snapshot.pending_entry_orders_count) is not int or snapshot.pending_entry_orders_count < 0:
        raise RiskInputRejected("invalid_pending_entry_orders_count")
    if snapshot.open_positions_count != len(open_risks) or snapshot.pending_entry_orders_count != len(pending_risks):
        raise RiskInputRejected("risk_snapshot_count_mismatch")

    net_daily_pnl = realized + floating + commission + swap
    if equity != baseline + net_daily_pnl:
        raise RiskInputRejected("daily_pnl_equity_reconciliation_mismatch")
    daily_loss_pct = max(Decimal("0"), -net_daily_pnl) / baseline * Decimal("100")
    proposed_pct = proposed / equity * Decimal("100")
    projected_open_risk_pct = (sum(open_risks, Decimal("0")) + sum(pending_risks, Decimal("0")) + proposed) / equity * Decimal("100")
    projected_count = snapshot.open_positions_count + snapshot.pending_entry_orders_count + 1

    reasons = []
    if daily_loss_pct >= policy.daily_loss_limit_pct:
        reasons.append("daily_loss_entry_lock")
    if proposed_pct > policy.per_trade_risk_pct:
        reasons.append("per_trade_risk_limit")
    if projected_open_risk_pct > policy.aggregate_open_risk_pct:
        reasons.append("aggregate_open_risk_limit")
    if projected_count > policy.max_open_orders_and_positions:
        reasons.append("max_open_orders_and_positions")
    if spread > policy.max_spread_points:
        reasons.append("spread_limit")
    if slippage > policy.max_slippage_points:
        reasons.append("slippage_limit")
    if stop_distance < policy.min_stop_distance:
        reasons.append("minimum_stop_distance")
    if free_margin < policy.min_free_margin_pct:
        reasons.append("free_margin_floor")
    if not candidate.has_stop_loss or not candidate.has_take_profit:
        reasons.append("protective_sl_tp_required")
    if snapshot.last_entry_at_epoch is not None:
        if type(snapshot.last_entry_at_epoch) is not int or snapshot.last_entry_at_epoch > now_epoch:
            raise RiskInputRejected("invalid_last_entry_timestamp")
        if now_epoch - snapshot.last_entry_at_epoch < policy.cooldown_seconds:
            reasons.append("entry_cooldown")

    return RiskDecision(
        approved=not reasons,
        reasons=tuple(reasons),
        daily_loss_pct=daily_loss_pct,
        proposed_trade_risk_pct=proposed_pct,
        projected_aggregate_open_risk_pct=projected_open_risk_pct,
        projected_open_orders_and_positions=projected_count,
        policy_version=policy.version,
        snapshot_id=snapshot.snapshot_id,
    )
