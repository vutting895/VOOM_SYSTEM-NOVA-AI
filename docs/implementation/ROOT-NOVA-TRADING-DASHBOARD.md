# Root Frontend — NOVA Trading Dashboard Integration

## Scope

The NOVA Trading Dashboard and MT5 Connection Center are integrated into the existing Root Frontend (Vite + React Router 7). The dashboard is served by the existing root build and Netlify root publish configuration; it is not a second application deployment.

Routes:
- `/nova-trading` — read-only NOVA trading runtime and risk overview
- `/trading` and `/live` — aliases for the NOVA Trading Dashboard
- `/mt5-connection` — read-only MT5 Bridge connection center

The primary navigation includes a NOVA Trading link.

## Runtime configuration

Set `VITE_NOVA_API_BASE_URL` to the approved NOVA API base URL in the Root Frontend deployment environment. Do not put credentials, broker passwords, private keys, service-role keys, or tenant secrets in this variable.

The page reuses the Root Frontend Supabase Auth session and sends its access token as a Bearer token to the NOVA API. If the API URL or session is missing, the page reports unavailable status; it does not fall back to demo values.

## API boundary

The Root Frontend calls only:
- `GET /v1/bridge/status`
- `GET /v1/bridge/account`
- `GET /v1/risk/policy`

No write methods or order/funds endpoints are implemented. Quotes, candles, positions, pending orders, and historical deals remain unavailable until separately reviewed owner-scoped read-only endpoints exist.

## Safety invariants

- `ordersEnabled=false`
- `executionEnabled=false`
- `liveTradingEnabled=false`
- `order_submission_enabled=false`
- No broker credentials in browser state.
- Trading Engine and execution authority remain in NOVA backend / terminal-side MT5 bridge.
- A bridge heartbeat is transport health only, not proof that a strategy is trade-ready.

## Deployment gate

The root `netlify.toml` builds the root Vite app and publishes `dist`; after integration it will include these routes. Do not deploy until the exact `VITE_NOVA_API_BASE_URL` value, Auth behavior, CORS policy, and build checks have been verified on the preview deployment.
