# NOVA MT5 Trading Dashboard — Read-only Delivery

- Date: 2026-11-30
- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`
- Base: `4662a661da04b59523d5c5f80d1620d806f4865c`
- Branch: `feature/nova-mt5-trading-dashboard-readonly-20261130`
- Scope: Command Center frontend integration with the existing MT5 read-only bridge.
- Status: frontend implementation; backend data expansion remains gated.

## Architecture decision

Reuse the existing chain:

`NOVA Command Center → authenticated NOVA Worker → MT5 read-only proxy → relay → dedicated Windows MT5 bridge → Exness Demo terminal`

Do not add a second MT5 connector, browser-to-terminal connection, credential form, generic proxy, or broker write endpoint. The browser uses the authenticated NOVA API client only.

## Implemented UI scope

- MT5 Connection Center: authenticated bridge heartbeat, latency, last heartbeat/sync, masked account login, broker server, currency and leverage.
- NOVA Trading: bridge state, broker metadata, server-owned risk policy where available, and explicit unavailable states for data not yet exposed by the current API contract.
- Removed demo watchlist prices, synthetic chart series, demo positions/orders/history from the Trading page.
- Clearly labels read-only and live-trading-disabled state.

## Current API boundary

The existing Command Center API contract currently exposes:
- `GET /v1/bridge/status`
- `GET /v1/bridge/account`
- `GET /v1/risk/policy`

It does not yet expose normalized quote/candle, open-position, pending-order, or historical-deal endpoints to this frontend. The UI must not fabricate those datasets. A future backend work order must define owner-scoped response schemas, freshness/provenance fields, bounds, tenant isolation tests, and read-only negative tests before the UI consumes them.

## Safety invariants

- `ordersEnabled=false`
- `executionEnabled=false`
- `order_submission_enabled=false`
- `liveTradingEnabled=false`
- No POST/PUT/PATCH/DELETE calls.
- No credentials or broker secrets in browser state, URL, local storage, logs, or source control.
- No production deploy, Worker secret changes, Supabase grant changes, or live account connection as part of this branch.

## Acceptance checks

- Typecheck, lint, tests, and production build must pass on the exact PR head.
- Confirm missing API configuration renders unavailable states.
- Confirm no mock price, mock equity, mock position, or random success path remains in the Trading page.
- Confirm existing read-only request guard and backend tenant guard remain unchanged.
