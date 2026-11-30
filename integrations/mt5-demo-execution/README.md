# NOVA MT5 Demo Execution Adapter — disabled scaffold

Status: **preflight-only; broker dispatch is not implemented or authorized**.

This package is isolated from the existing read-only MT5 Bridge/Proxy/Relay. It contains no MetaTrader5 import, broker network listener, order-send call, or mutation route.

## Current behavior

- Validates an HMAC-signed command envelope bound to tenant, connection, pinned account login/server, expiry, command ID and nonce.
- Uses a local SQLite replay guard for one-time nonce consumption.
- Verifies MT5 account trade mode is Demo, Exness identity, pinned account/server and terminal connectivity.
- Parses volume and protection prices with Decimal-safe values; binary floats are rejected.
- Returns a preflight result only. Risk is explicitly reported as `not_evaluated`.
- `dispatch_demo_order` always raises `ExecutionDisabled`.

The adapter does not claim risk approval, broker connectivity, or order execution. No secret is stored in source; HMAC material must be provisioned out-of-band in a future, separately approved integration.

## Local tests

```sh
python -m py_compile adapter.py command_contract.py test_adapter.py
python -m unittest -v
```

All three trading flags are hard-coded false in this scaffold:
`ordersEnabled=false`, `executionEnabled=false`, `liveTradingEnabled=false`.


## Risk contract — development-only addition

`risk_policy.py` is a pure Decimal-based entry-risk calculation contract. It has no MT5 import, network listener, database, or broker dispatch. It requires an authenticated, read-only Demo account snapshot whose monetary fields have already been normalized to USD by a separately verified adapter. It binds its calculation to a canonical candidate request hash.

The policy carries the previously owner-confirmed numeric limits:
- 1% of current USD Equity maximum risk per proposed trade
- 10% of fixed broker-day-start USD Equity daily-loss threshold, using realized P/L + floating P/L + commission + swap; entry lock only
- 9% maximum aggregate open risk
- 5 maximum combined open positions and pending entry orders

The default policy intentionally leaves symbol/session allowlists, freshness limits, spread/slippage ceilings, minimum stop distance, free-margin floor, cooldown and partial-fill policy unset. An incomplete policy raises a blocking error. Test fixtures use illustrative values only; they are not production settings and must not be copied into runtime configuration without owner review.

A positive calculation result is not a signed Risk Gateway approval, execution permission, or broker authorization. The current adapter remains preflight-only and its dispatch method remains hard-disabled. No Brain route, durable ledger, kill switch, broker reconciliation, MT5 command listener or broker write was added by this change.

Run:
```sh
python -m unittest -v integrations/mt5-demo-execution/test_risk_policy.py
```
