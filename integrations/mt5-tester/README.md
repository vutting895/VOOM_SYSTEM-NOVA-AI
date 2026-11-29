# NOVA MT5 Strategy Tester Smoke Fixture

Status: **UNCOMPILED / NOT RUNTIME-VERIFIED**.

This EA is an infrastructure smoke fixture, not a production strategy and not a candidate for profitability claims. It uses a simple EMA(9/21) cross solely to verify that the native MT5 Strategy Tester can load an EA, read historical bars, simulate market orders, apply SL/TP, and export a report.

## Hard safety boundary
- `OnInit()` fails unless `MQLInfoInteger(MQL_TESTER)` is true.
- `OnTick()` repeats the Tester-context check before any CTrade call.
- It must not be attached to a live or Demo chart. Outside Strategy Tester it is designed to refuse initialization.
- Strategy Tester orders are simulated by MT5; this EA has no external broker transport or network code.
- This is not the NOVA Unified MT5 EA and does not authorize Demo/Live execution.
- Keep `ordersEnabled=false`, `executionEnabled=false`, and `liveTradingEnabled=false`.

## Initial tester procedure
1. Compile in MetaEditor on the target Windows MT5 installation; retain the complete compiler log.
2. Open Strategy Tester and select this EA, the intended Exness symbol (verify exact symbol name), M15 signal timeframe, and a bounded historical date range.
3. Select **Every tick based on real ticks** when the broker's history is available. Record the actual tick model and data availability; do not silently substitute another model.
4. Use a fixed, recorded spread/commission configuration and the fixture defaults. Do not optimize parameters for profitability.
5. Run one deterministic smoke test and export the native MT5 report.
6. Record terminal build, symbol specification, date range, tick model, spread, inputs, EA SHA-256 and report SHA-256 in the Tester Run Manifest.
7. Inspect Experts/Journal logs for `NOVA_TESTER_SMOKE_READY`, simulated order retcodes, and `NOVA_TESTER_SMOKE_RESULT`.

## Acceptance
- Native MetaEditor compile succeeds on the user's actual MT5 build.
- Outside Tester, initialization is rejected and no trade method is reachable.
- In Tester, the EA creates a reproducible simulated trade ledger when signals occur.
- Report and manifest hashes are recorded.
- No Demo/Live account order is sent.

This fixture validates the Tester host path only. Actual strategy modules must be ported and parity-tested separately before any research-performance claim.
