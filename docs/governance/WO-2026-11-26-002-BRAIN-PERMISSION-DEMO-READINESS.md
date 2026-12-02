# WO-2026-11-26-002 — NOVA Brain Core, Permission Engine and Exness Demo Execution Readiness

Status: IN_PROGRESS — read-only Brain/Permission slice and Demo preflight scaffold committed; full validation remains blocked.
Central registry: https://github.com/vutting895/voom-shared-contracts/blob/main/work-orders/WO-2026-11-26-002-nova-brain-permission-demo-readiness.md
Approval: User explicitly approved this scoped Work Order and autonomous continuation on 2026-11-26 (Asia/Bangkok).
Baseline: NOVA main 56bf51d2e719a4cc79d73421e135099175a1e300.
Related candidates: PR #334, #336, #276, #277, #278, #414, #426, #429. Reference/reuse only; do not merge, close, rebase, force-push or modify these PRs.

## Objective
Deliver Brain Core orchestration within the existing System Hub/Remote MCP Gateway, deterministic backend Permission Engine, and a separate disabled-by-default Exness Demo Execution Adapter. Reuse existing contracts and components; do not create a second Gateway, duplicate research runtime, or duplicate broker service.

## Scope
- Audit current Main, tracker, logs, existing PR candidates, approval lifecycle, identity/tenant model, risk services and MT5 boundaries.
- Define typed Brain intents/events, lifecycle state, correlation, bounded tool routing and failure handling.
- Enforce server-side permissions using verified principal, tenant/resource ownership, capability allowlists, expiry, nonce/idempotency, policy version and immutable approval/payload binding.
- Reuse reviewed PR #334/#336 execution candidates and PR #276–278 policy/risk/decision work only after exact-head review.
- Implement isolated Demo adapter scaffold and simulator/preflight only. No broker dispatch is reachable in this phase.
- Preserve the read-only MT5 Bridge/Proxy/Relay unchanged.
- Add deterministic unit, integration, negative authorization, replay, tenant isolation, audit redaction and disabled-state tests.
- Update Issue #36 and logs/OPERATIONS.md with exact SHA, changed paths, tests and evidence.

## Invariants
ordersEnabled=false
executionEnabled=false
liveTradingEnabled=false

No actual Demo order, position/order mutation, Live connection, broker write, production DB/schema change, production secret/permission change, deployment, paid service, infrastructure provisioning, fund movement or withdrawal. Datacenter remains sole owner of research/learning computation and authoritative research lineage.

## Governance
This Work Order follows the owner-approved Main-only direction for this exact scope. Issue #36 contains a conflicting legacy PR-only statement; the owner explicitly approved this Work Order's Main-only delivery. Record this narrow exception in the tracker. Do not reinterpret it as a general policy change for unrelated work.

## Phases
0. Source/overlap audit — preliminary review found the candidate PRs above; complete exact-head paths, dependencies and CI review before source changes.
1. Brain Core contracts and orchestration boundary — existing Hub/Gateway only; Brain cannot grant execution permission.
2. Permission Engine — deny-by-default, tenant/resource binding, capability checks, expiry/replay protection and immutable audit.
3. Demo Execution Adapter scaffold — separate process/command namespace; preflight/simulator only; no broker dispatch.
4. Exact-head tests and security validation — jobs must receive runner assignment and execute inspectable steps; runner_id=0/empty steps are not test evidence.
5. Readiness dossier — threat model, account/environment proof, risk policy, idempotency, kill-switch, reconciliation, audit and simulator evidence; no activation.

## Stop conditions
BLOCKED_DECISION for scope expansion, authentication/authorization policy change, production release or broker execution authority. BLOCKED_DEPENDENCY for unresolved identity/schema mapping, missing dependencies, unavailable test runner or missing evidence. The user's no-repeat-approval instruction applies only within this Work Order; activation and production gates remain mandatory.

## Initial status
Phase 0 IN_PROGRESS. No runtime code, broker mutation, test PASS, deployment or activation is claimed by this registration.


## Implementation checkpoint — 2026-11-26

- Main after implementation: `442f59f906786af78fe70d8dc3a0cc7dc0043915`.
- Brain Core: `integrations/system-hub/brain-core.js` plus a typed `POST /v1/brain/intents` route in the existing System Hub. Only account/quote reads are routed; order submission is rejected with 423.
- Permission Engine: `integrations/system-hub/permission-engine.js`; owner-scoped connected Demo read allowlist; mutation/transfer/withdrawal denied; no caller-supplied permissions.
- Demo adapter scaffold: `integrations/mt5-demo-execution/adapter.py`, `command_contract.py`, tests and README. HMAC tenant/account binding, replay guard, Demo identity verification, Decimal-safe values, preflight only, risk not evaluated, dispatch hard-denied.
- Local exact-blob tests: Node 8/8 PASS; Python 7/7 PASS; py_compile PASS. Route integration tests authored but NOT EXECUTED.
- Exact-head CI: no GitHub Actions run returned; CircleCI Pipeline ERROR (#2528). Hosted integration validation BLOCKED_DEPENDENCY.
- Netlify: no deploy initiated; published production remains at commit 03b71d01ce2ddedf7da1ee17d296f8880dde6e10; recent main deploys skipped for credit usage exceeded.
- Phases 1–3: IMPLEMENTED / REVIEW_REQUIRED (thin slice/scaffold only). Phase 4: BLOCKED_DEPENDENCY. Phase 5: NOT STARTED.
- Safety flags remain false. No broker writes, Demo activation, Live Trading, production changes, secrets/permissions or Datacenter changes.


## Additional validation update — 2026-11-26

- Added an AST-based source regression test for absence of MetaTrader5 imports and broker mutation calls in adapter.py.
- Re-ran local exact-blob tests: Node 8/8 PASS; Python 8/8 PASS; py_compile PASS; route integration test syntax check PASS.
- Updated Python test Git blob SHA: f6c0c3795db67249cf000d8bc636dbf3e26fe126; it matches the locally tested file.
- System Hub route integration tests remain NOT EXECUTED; full Worker bundle check, exact-head hosted CI and independent security review remain outstanding.
- Latest NOVA Main at this checkpoint: 9f386a6c4f4c8f7a3b11ad8e6b7bd503768d0f23.


## Latest status recheck — 2026-11-26

- Latest Main including operations log and Issue #36 synchronization: 20f753d945b74a6b92a563fec8b30dae4502f64e.
- Exact Main combined status: CircleCI Pipeline ERROR (#2533), Vercel deployment-context failures, no GitHub Actions run returned. Provider status does not prove source tests executed or failed.
- Netlify production remains on older published commit 03b71d01ce2ddedf7da1ee17d296f8880dde6e10; latest listed production deploys are skipped for credit usage exceeded.
- Work remains IN_PROGRESS; route integration tests and full Worker bundle tests remain NOT EXECUTED. Broker dispatch and all trading flags remain hard-disabled.


### Approved NOVA Challenge Demo-only Execution extension — 2026-12-02

- Central Work Order `WO-2026-11-26-002` was amended on 2026-12-02 after explicit user approval. Central registry commit: `3248b80325c597bd586ff2e4e770d43c48125597`.
- Conditional scope: develop and validate actual broker-write capability for Exness MT5 Demo only. This is not permission for immediate order dispatch. Dispatch remains disabled until Risk Gateway, Kill Switch, Idempotency, Strategy/Runtime Security and final Acceptance evidence all pass.
- Challenge: USD 30 Demo starting balance (must be verified), exclusive strategy 4H Bias + 5M Entry, Win Rate >60% AND Daily ROI >60%, aspiration USD 100/day. These are targets, not guarantees. Require at least 30 closed OOS trades, net-of-cost evidence, PF >1.0 and walk-forward robustness before strategy acceptance.
- Required controls: trusted authenticated server-side account/tenant context; verified account currency/denomination and USD normalization; fresh broker snapshots; per-trade/daily/aggregate risk and position limits; immutable intent-bound risk receipt; server-side fail-closed kill switch; durable intent and idempotency key; replay/duplicate/expiry protection; broker reconciliation and no blind retry after ambiguous submission; independent security review; exact-SHA executed tests and rollback/runbook.
- Only after final Acceptance may ordersEnabled and executionEnabled be enabled for the isolated Exness Demo adapter. liveTradingEnabled must remain false and enforced server-side at all times. No Live credentials/endpoints, real-money funding, transfers, withdrawals, production deployment/schema/secrets/permissions or generic MT5 mutation API.
- This is a narrow exception to the prior Demo read-only restriction for WO-2026-11-26-002 only. It does not alter general NOVA or other Work Order policies.


## Owner-approved Demo risk policy parameters — 2026-12-02

- Per-trade planned loss cap: **1.0% of current verified USD-normalized equity**.
- Broker-day cumulative loss lock: **10.0% of the broker-day starting equity**, measured against the persisted broker-day opening snapshot and reconciled realized + unrealized PnL and applicable costs.
- Aggregate open risk ceiling: **9.0% of verified USD-normalized equity** across active positions and reserved/in-flight intents.
- Maximum concurrency: **5 combined open positions and pending/in-flight order intents**; count broker state and durable reservations together to prevent duplicate or concurrent bypass.
- Any unknown currency/denomination, contract/tick-value, stale account/quote/position/order snapshot, missing SL, missing cost estimate, missing day-start snapshot, or reconciliation ambiguity must fail closed.
- These are risk-policy ceilings, not promises that a minimum lot can be traded safely. If broker minimum volume exceeds the 1% loss cap, reject the trade; never round lot size upward to meet minimum volume.
- These values are policy requirements to implement and test, not evidence that the current Risk Gateway enforces them. They do not authorize Live Trading.
