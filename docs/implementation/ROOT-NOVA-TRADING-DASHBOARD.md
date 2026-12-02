# Root Frontend — NOVA Trading Dashboard Integration

## Scope

The NOVA Trading Dashboard and MT5 Connection Center are integrated into the existing Root Frontend (Vite + React Router 7). The dashboard is served by the existing root build and Netlify root publish configuration; it is not a second application deployment.

Routes:
- `/nova-trading` — read-only NOVA trading runtime and account overview
- `/trading` — alias for the NOVA Trading Dashboard
- `/live` — existing Quickit Market Fleet route, preserved unchanged
- `/mt5-connection` — read-only MT5 Bridge connection center

## Canonical data services

- Supabase Auth and database: `Voom_system`, project ref `tlyyxufuiimrbaksoitf`
- Supabase URL: `https://tlyyxufuiimrbaksoitf.supabase.co`
- Authenticated backend: `https://voom-system-hub.suwapat787.workers.dev`
- MT5 read-only data path: System Hub → `voom-mt5-readonly-proxy` → tenant-isolated Bridge Relay
- NOVA AI Worker Auth: `voom-system-nova-ai` also uses Voom_system

The Root Frontend must not connect to the inactive legacy NOVA Supabase project `rovhmjeowracayicbqij`.

## Runtime configuration

Local configuration:
- `VITE_SUPABASE_URL=https://tlyyxufuiimrbaksoitf.supabase.co`
- `VITE_SUPABASE_ANON_KEY=<Voom_system publishable/anon key>`
- `VITE_NOVA_API_BASE_URL=https://voom-system-hub.suwapat787.workers.dev`

The current Netlify site already has `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` pointing to Voom_system. The Root Vite build is configured to expose only the explicit `NEXT_PUBLIC_SUPABASE_*` prefix and the Supabase client falls back to those existing public values, so no Netlify secret migration is required. The dashboard defaults to the known System Hub URL unless `VITE_NOVA_API_BASE_URL` overrides it.

Only a publishable/anon key belongs in browser configuration. Never put service-role keys, database passwords, broker credentials, private keys, or tenant route secrets in `VITE_*` variables.

The page reuses the Root Frontend Supabase Auth session and sends its access token as a Bearer token. The System Hub validates the token independently and scopes connection records to the authenticated user.

## API boundary

The page calls only:
- `GET /v1/connections`
- `GET /v1/connections/{id}/status`
- `GET /v1/connections/{id}/account`

The dashboard does not call the POST connection check or creation endpoint. It does not call the unavailable `/v1/bridge/*` or `/v1/risk/policy` routes. Risk thresholds remain explicitly unavailable until a reviewed read-only endpoint exists.

System Hub already provides an authenticated, owner-scoped read-only quotes endpoint: `GET /v1/connections/{id}/quotes?symbol=XAUUSDm&timeframe=M1&count=3` (symbol/timeframe/count are validated and bounded). The current Root Dashboard has not yet integrated/rendered this endpoint, so its Market Data panel remains explicitly unavailable rather than showing stale or mock values. Positions, pending orders, and historical deals remain unavailable until separate owner-scoped read-only endpoints exist.

## Safety invariants

- `ordersEnabled=false`
- `executionEnabled=false`
- `liveTradingEnabled=false`
- `order_submission_enabled=false`
- No broker credentials in browser state.
- Trading Engine and execution authority remain in NOVA backend / terminal-side MT5 bridge.
- A connection record is not proof of Bridge health; the dashboard marks the Bridge verified only after an authenticated account read succeeds.

## Deployment gate

The root `netlify.toml` builds the root Vite app and publishes `dist`. Validate Root Frontend Auth against Voom_system, System Hub CORS, authenticated owner-scoped API reads, and the read-only safety contract on a preview before production deployment.
