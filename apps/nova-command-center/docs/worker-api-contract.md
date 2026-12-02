# NOVA Worker API contract (Cloudflare Workers)

The browser is untrusted. All authorization happens in the Worker.

## Auth
- Every endpoint except `/v1/health` requires `Authorization: Bearer <Supabase access token>`.
- Canonical Supabase project is `Voom_system` (`tlyyxufuiimrbaksoitf`); the former NOVA-specific project is inactive.
- If this standalone Worker uses JWKS validation, the JWKS URL must be `https://tlyyxufuiimrbaksoitf.supabase.co/auth/v1/.well-known/jwks.json`; validate `exp` and `aud=authenticated`.
- Role = `app_metadata.nova_role` ∈ {admin, operator, viewer}. Missing/unknown ⇒ **403** (fail closed). Never read `user_metadata`.
- 401 = bad/missing token, 403 = insufficient role.

## Endpoint compatibility note

This is the standalone NOVA Command Center contract. The Root Frontend Trading Dashboard does not call these legacy `/v1/bridge/*` routes. It uses the deployed System Hub routes documented in `docs/implementation/ROOT-NOVA-TRADING-DASHBOARD.md`.

## Endpoints (planned read-only contract)
| Path | Min role | Response |
|---|---|---|
| `/v1/health` | none | `{status:"ok"\|"degraded"\|"down", version, time, liveTrading:false, brokerWrites:false}` |
| `/v1/me` | viewer | `{id,email,role}` |
| `/v1/services` | viewer | `{services:[{name,status}]}` |
| `/v1/bridge/status` | viewer | `{connected,lastHeartbeat,lastSync,latencyMs}` |
| `/v1/bridge/account` | operator | `{server,login,currency,leverage,tradeAllowed:false}` |
| `/v1/risk/policy` | viewer | `{dailyLossLimit,maxExposure,maxOrders,rules[]}` |
| `/v1/approvals` | operator | `{items:[{id,kind,requestedBy,createdAt,status,decidedBy?}]}` |
| `/v1/audit` | operator | `{events:[{id,at,actor,action,level}]}` |
| `/v1/assistant/status` | viewer | `{provider,model,ready}` |

## Explicitly out of scope

No order placement, position close, withdrawal, transfer, deposit or account mutation endpoints. The Root Frontend dashboard blocks non-GET calls and uses only the owner-scoped System Hub read endpoints.

## Future write endpoints (not implemented)

Emergency-stop and approval decisions must be POSTs on the Worker with role checks, idempotency keys, and an audit row written with the service role into `nova.*`. The UI must only show "confirmed" after the Worker returns confirmation.

Secrets (`wrangler secret put`): model provider key, MT5 bridge credentials, Supabase service role (only if writing audit rows). Never expose service-role credentials to a browser.
