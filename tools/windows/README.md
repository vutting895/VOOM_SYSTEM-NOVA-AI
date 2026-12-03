# Windows Runtime: Git-Managed MT5 Bridge

## Operating model

- **Development source of truth:** `vutting895/VOOM_SYSTEM-NOVA-AI` on GitHub, with changes reviewed and committed through Git.
- **Windows is a runtime host only:** keep the MT5 desktop terminal, a small bootstrap launcher, the Bridge runtime checkout, its isolated Python environment, and private tenant configuration.
- **Do not edit application source in `C:\Program Files\voom_system` or `C:\Program Files\nova`.** Edit in a Git branch and merge through the repository workflow instead.
- The launcher retrieves the Bridge from `main` each time it starts. It uses a shallow sparse checkout of `integrations/mt5-readonly-bridge/` and `tools/windows/` under `C:\VOOM-Bridge\runtime\repo`; the bootstrap refreshes its own copy from the selected Git branch (default `main`).
- The launcher refuses to overwrite a dirty runtime checkout, refuses unexpected Git remotes, and does not put secrets in Git, command-line arguments, or logs.

## What must remain on Windows

1. The MT5 terminal logged in to the intended account. Cloudflare cannot run the Windows MT5 terminal.
2. Git for Windows and Python 3.11 (64-bit).
3. One bootstrap copy at `C:\VOOM-Bridge\run-bridge-from-git.ps1`.
4. Production tenant secrets remain under `%LOCALAPPDATA%\VOOM_SYSTEM\secrets\` to preserve the existing runtime; staging tenant secrets are isolated under `C:\VOOM-Bridge\secrets\staging\`. Each environment has its own `mt5-tenant-id.txt` and `mt5-bridge-<tenant-id>.token`. Never reuse a token between environments or commit these files.
5. The generated runtime checkout and `.venv`, which the launcher refreshes from Git and reuses. They are runtime files, not the development workspace.

## One-time setup

1. Ensure Git Credential Manager can read the private repository. Authenticate using the normal Git Credential Manager sign-in flow; do not put a personal access token into this script, a URL, or chat.
2. Install Python 3.11 (64-bit) and ensure `py -3.11` works.
3. Copy `run-bridge-from-git.ps1` from this directory to `C:\VOOM-Bridge\run-bridge-from-git.ps1`. This one small copy is the bootstrap needed to retrieve the rest of the source from a private repository.
4. Confirm the private tenant files exist. Do not create placeholder tokens to bypass the safety checks.
5. Run the bootstrap from the same Windows user session as MT5:

```powershell
& "C:\VOOM-Bridge\run-bridge-from-git.ps1"
```

The first run clones the selected branch and installs Bridge dependencies if needed. Later runs update to the latest commit on that same branch and reinstall dependencies only when `requirements.txt` changes. It reports the commit used before starting the selected runner.


## Staging-only Windows run

Staging uses separate local credentials and a separate relay. Create and provision staging credentials only under `C:\VOOM-Bridge\secrets\staging\`. Never reuse the production tenant ID or token.

Create a separate staging tenant ID and random token locally before provisioning. Run `tools/windows/new-staging-bridge-credentials.ps1 -TenantId '<existing-bridge-route-id>'` once, using the exact `bridge_route_id` already assigned to the staging `broker_connections` record. It stores a new random token under the protected staging secrets directory and does not print it. Do not generate a new route ID unless the staging database record is deliberately updated by an authorized administrator. Do not copy production credential files into the staging folder.

Run the bootstrap from the intended Windows user session and the reviewed staging branch:

```powershell
& "C:\VOOM-Bridge\run-bridge-from-git.ps1" -Staging -Branch feature/staging-mcp-bridge-isolation-20261201
```

Staging binds only to `127.0.0.1:8788` and connects outbound to `wss://voom-mt5-bridge-relay-staging.suwapat787.workers.dev/connect`. It does not connect to the production relay. Provision the staging route only with `tools/windows/provision-mt5-relay-route-staging.ps1 -ConfirmSingleTenantRoute`; that helper targets only staging Workers and reads only the staging credential directory.
## Relay transport (no custom domain)

The tenant-aware Bridge runner starts FastAPI only on 127.0.0.1:8787, then opens an authenticated outbound WSS session to https://voom-mt5-bridge-relay.suwapat787.workers.dev. This path does not use the voom.ai zone, a named Cloudflare Tunnel, a custom hostname, or a public inbound port. No local cloudflared process is needed for this Bridge path.

After the relay Worker is deployed and reviewed, the one-tenant provisioning helper is tools/windows/provision-mt5-relay-route.ps1. It writes MT5_TENANT_ROUTES to the relay Worker from local private files without printing the value. Because it replaces the relay route map, run it with -ConfirmSingleTenantRoute only after confirming that only one tenant entry should exist; use an approved complete map for multi-tenant setup.

A successful Worker health response proves only that the Worker is deployed. Do not mark the Supabase connection connected until the authenticated route reaches the intended Exness Demo terminal and passes tenant isolation checks.

## Cleanup rules

The legacy checkout found during the initial audit had local modifications and untracked directories. **Do not delete the whole legacy directory yet.** First compare those local-only items against GitHub and preserve or upload anything not already committed. Build caches and dependency folders may be removed only after the new launcher can refresh the Bridge and the Bridge starts correctly.

Do not remove the MT5 terminal, the `C:\VOOM-Bridge\secrets` folder, or the one-file bootstrap. Do not place `.env`, account credentials, tenant tokens, or terminal passwords in Git.

## Safety boundary

The Bridge remains GET-only, tenant-guarded, and read-only. This launcher does not submit orders and does not enable live trading. A successful process start or relay Worker health response is not proof the account is connected: verify the authenticated relay and the signed-in user's route end to end before reporting a connection as ready.
