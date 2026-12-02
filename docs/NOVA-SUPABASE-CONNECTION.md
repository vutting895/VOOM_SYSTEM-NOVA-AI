# NOVA Supabase connection

Canonical shared project: `Voom_system`  
Project ref: `tlyyxufuiimrbaksoitf`  
Project URL: `https://tlyyxufuiimrbaksoitf.supabase.co`  
Region: `ap-southeast-1` (Singapore)

The former NOVA-specific project ref `rovhmjeowracayicbqij` is inactive and is not the target for this Root Frontend integration.

## Frontend configuration

Local configuration may use:
- `VITE_SUPABASE_URL=https://tlyyxufuiimrbaksoitf.supabase.co`
- `VITE_SUPABASE_ANON_KEY=<Voom_system publishable/anon key>`
- `VITE_NOVA_API_BASE_URL=https://voom-system-hub.suwapat787.workers.dev`

The current Netlify site already has `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` set to this same Voom_system project. Root Vite is configured to expose only the explicit `NEXT_PUBLIC_SUPABASE_*` prefix, and the Supabase client uses those as fallbacks. Do not copy or rotate environment values unnecessarily.

Only a publishable/anon key belongs in browser configuration. Never expose a service-role key, database password, JWT signing secret, or provider credential in any browser-prefixed variable.

## Existing database evidence

The active Voom_system project already contains the required integration foundations:
- `public.broker_connections` — owner-scoped Exness MT5 Demo connection records
- `public.nova_analysis_jobs` and `public.nova_analysis_audit_events` — durable NOVA analysis lifecycle
- `public.system_controls` and `public.risk_guard_decisions` — system/risk control records
- `nova.mt5_broker_connections` — separate NOVA MT5 connection namespace

The relevant tables have Row Level Security enabled. The `broker_connections` read policy is scoped to `auth.uid() = user_id`; insert policy permits only a pending Exness MT5 Demo record with no bridge route assigned. No database schema migration or data copy is required for the frontend switch.

## Auth and API

- Shared Supabase JS client uses PKCE, persisted sessions, and token refresh.
- Root Frontend reuses the authenticated Supabase session.
- System Hub independently validates the Supabase access token and scopes broker connections to the authenticated user.
- Production System Hub and NOVA AI Worker Cloudflare bindings now point to Voom_system.
- The MT5 read-only proxy Supabase URL secret now points to Voom_system; its existing publishable key already matched the target project.
- Trusted roles, when needed, must come from `app_metadata`, never user-editable metadata.

## Safety

- Browser reads only authenticated GET endpoints.
- System Hub exposes `GET /v1/connections`, `GET /v1/connections/{id}/status`, and `GET /v1/connections/{id}/account`.
- No order placement, position close, withdrawal, transfer, deposit, or account mutation is exposed by this dashboard.
- `ordersEnabled=false`, `executionEnabled=false`, `liveTradingEnabled=false`, and `order_submission_enabled=false` remain required.
