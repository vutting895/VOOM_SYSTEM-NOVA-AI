# NOVA Remote MCP Operations Log

Append-only integration history. Timestamps are UTC. Never record bearer tokens, Supabase secrets, Tunnel tokens, or private connection credentials.

## 2026-11-24 — NOVA-DATACENTER-001

- Actor: ChatGPT GitHub integration, acting on the repository owner's instruction to connect Datacenter through the existing NOVA API.
- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; all implementation writes were made on `main`.
- Datacenter repository: `vutting895/Datacenter`.
- NOVA main SHA before this log entry: `db4173af84dc7505e00bf281b6830e2b92b41250`.
- Changes:
  1. Added `integrations/remote-mcp-worker/src/datacenter-client.js` with fixed HTTPS `DATACENTER_MCP_URL` validation, stateless MCP initialize/notification/tool-call flow, bounded timeout, and forwarding of the signed-in user's existing Supabase Bearer session.
  2. Routed the Datacenter Learning tool group through the existing `voom-system-mcp` Gateway. No second NOVA Gateway or per-worker MCP server was created.
  3. Added `dataset_collect_mt5`, a read-only wrapper over the existing Exness MT5 Demo Bridge. It requests closed candles, excludes the still-forming candle, preserves source order and exact broker symbol casing, builds a typed UTC manifest, and forwards rows to Datacenter ingestion. It never approves the dataset.
  4. Updated tool catalog smoke checks to 41 tools and added Node tests for session forwarding, fixed endpoint rules, stateless MCP initialization, and closed-candle conversion.
  5. Updated the existing Cloudflare deployment workflow to pass the operator-controlled GitHub Actions variable `DATACENTER_MCP_URL` to the existing Worker when configured. The deployment smoke check verifies an unauthenticated Datacenter endpoint returns 401 when the variable is configured.
- Key code commits:
  - Client scaffold: `b4200552e8f78d96839818c0ce47b31b801f21b0`
  - Gateway tool routing: `f6b3ce221c975dcde716086886f52f532b7c4c4c`
  - MT5 ingestion adapter: `4b92e7f1b77a25bca8faf97866a79b7e90be6c39`
  - Latest Worker code/config commit before this log: `db4173af84dc7505e00bf281b6830e2b92b41250`
- Security invariants:
  - No caller-controlled upstream URL, owner ID, or tenant ID.
  - Original signed-in user session is forwarded and independently verified by Datacenter.
  - No Supabase service-role key or new shared service token.
  - MT5 source remains Demo/read-only; no order, position, withdrawal, transfer, or execution capability.
  - Missing Datacenter endpoint fails closed; no mock or local fallback.
- Validation: tests were added but the consolidated test run is deferred by owner instruction until the Datacenter host endpoint is provisioned and configured. No test PASS or production connection is claimed.
- Deployment state: Oracle Cloud VM and Cloudflare Tunnel hostname are not yet provisioned; `DATACENTER_MCP_URL` is not yet recorded as configured.
- Outcome: IN PROGRESS — code-level Gateway integration committed; hosted endpoint configuration and one final combined test run remain pending.


## NOVA-DATACENTER-001 — release-gate addendum

- Latest NOVA main SHA: `b502cd559967deb9a891950f0dbdae09e9860f18`.
- `Frontend CI` is now manual-dispatch only so the Remote MCP integration suite is run once after Datacenter is ready.
- The Cloudflare deployment workflow will not deploy the Remote MCP Worker until the GitHub Actions variable `DATACENTER_MCP_URL` is set to the fixed HTTPS Datacenter `/mcp` endpoint.
- When the endpoint is configured, the deployment workflow installs Wrangler and deploys the latest Remote MCP Worker regardless of whether the endpoint variable was added after the code commits. It then checks the 41-tool catalog, read-only safety, and unauthenticated rejection.
- When the endpoint is absent, Remote MCP deployment and its release smoke checks are skipped; existing Cloudflare worker safety checks remain separate.
- No Datacenter endpoint has been provisioned or recorded. No authenticated Gateway-to-Datacenter call or final test PASS is claimed.
- Outcome: IN PROGRESS — integration code and release gating are ready; host provisioning, endpoint configuration, and one consolidated validation remain pending.


## NOVA-DATACENTER-001 — final release-health addendum

- Current NOVA main SHA: `1125edbd8441f492bee8156d6b5a60c5decee032`.
- Remote MCP `/health` now exposes `learningServiceConfigured` without revealing the endpoint value.
- The Cloudflare deployment smoke check requires `learningServiceConfigured=true`, the 41-tool catalog, and read-only trading flags when the Datacenter URL is configured.
- Remote MCP deployment and its smoke checks remain skipped until the fixed Datacenter endpoint variable is present.
- Both relevant CI workflows remain manual-dispatch only. No tests were run.
- Outcome: IN PROGRESS — release gating is ready; Datacenter host provisioning, endpoint configuration, and one final consolidated test remain pending.


## OP-20261124-007 — Datacenter research/backtest Gateway integration

- NOVA main baseline at start: `4cc59e0c8f6c9b9404ec21e7388d05eec6fd7018`.
- Extended the existing `datacenter-client.js` catalog with `backtest_run`, `research_run_get`, and `research_run_list`.
- All three tools route through the existing `isDatacenterTool` → `callDatacenterTool` path and forward the authenticated user's existing Supabase Bearer session to the configured fixed Datacenter `/mcp` endpoint.
- Updated Gateway catalog tests and README to describe the new research tools and their limitations.
- The tool catalog exposes only the implemented `backtest` run type; walk-forward is not advertised until implemented.
- No direct browser-to-Datacenter API, no second MCP server, no environment variable/secret changes, no Worker deployment.
- Tests updated but not executed; final consolidated test gate remains pending.
- Outcome: IN PROGRESS. Next: implement Datacenter walk-forward orchestration and then replace NOVA frontend legacy Backtest service only after parity.


## OP-20261124-008 — Walk-forward replay tool wired through NOVA Gateway

- NOVA main baseline at start: `3cbe3db8de39fbf95f167e370afd81a95370b916`.
- Added `walk_forward_replay` to the Datacenter tool catalog and argument schema, including explicit train-context, purge-gap, test-window, and step controls.
- Extended `research_run_list` run-type filter to include `walk_forward`.
- Updated tool catalog tests and README.
- Scope qualification retained in tool description: evaluation-only replay of precomputed signals; it does not refit/retrain models per fold.
- All calls route through existing NOVA Remote MCP Gateway and fixed Datacenter `/mcp` client path. No new MCP service, no browser-direct endpoint, no deployment.
- Tests updated but not run pending the one consolidated test gate.
- Outcome: IN PROGRESS. Next: replace NOVA Backtest frontend service with typed Gateway calls after inspecting current UI expectations and implementing result/history parity.


## OP-20261124-009 — Frontend Learning, Intelligence, and Backtest cutover

- NOVA main baseline at start: `2b65f8975983e0ea161ae7b28a7d36265a94165d`.
- Frontend Gateway integration:
  - Added `src/api/mcpClient.ts` to call the existing NOVA Remote MCP Worker using the current Supabase session from `getSupabaseClient().auth.getSession()`. The access token is not copied to local storage or accepted from user input.
  - Added `src/services/datacenterResearchService.ts` for datasets, universes, models, training jobs, research runs, backtest and walk-forward replay.
  - Replaced Learning Dashboard with Datacenter Dataset/Universe/Model Registry views and explicit training submission/status/log access.
  - Replaced Trading Intelligence mock cards with persisted Datacenter model records only.
  - Replaced Backtest Simulator with approved dataset/version selection, explicit signal column, transaction cost controls, backtest/walk-forward replay, and Datacenter research history.
- Legacy service ownership:
  - `modelService.ts` now delegates to Datacenter.
  - `backtestService.ts` now delegates to Datacenter; removed Firebase/Firestore duplicate backtest persistence.
  - Removed legacy Intelligence/Learning/Backtest/Auto-Train methods from `src/api/apiClient.ts`.
  - Removed unverified symbol-only Auto-Train UI triggers from Chat and Settings; the Settings panel now explains the approved Dataset + pinned Universe requirement.
  - Removed inactive hard-coded Kaggle status/quota/session scaffolding and unused API methods from the frontend.
- Local server legacy routes now return HTTP 410 with explicit replacement tools for `/api/intelligence/models`, `/api/backtest/run`, `/api/learning/universe`, and symbol-only `/api/auto-train/*`.
- Updated frontend tests, read-only guard tests, sync documentation, service exports, and Cloudflare deploy health assertion to the current tool catalog count of 45. No deployment was triggered.
- Static review correction: preserved the truthful `trainingUnavailable` health payload after retiring the old Auto-Train routes.
- Tests and typecheck/build were NOT run. The Datacenter endpoint, CORS, browser auth, and full Gateway → Datacenter call are not yet verified.
- No broker write capabilities were added. No production deployment or secrets were changed.
- Outcome: IN PROGRESS. Next: run static typecheck and source review when the migration slice is complete; then implement actual model walk-forward refit and remaining ML runtimes before one consolidated validation pass.


## OP-20261124-010 — Expose Datacenter XGBoost training option

- Learning Dashboard model-family choices now include XGBoost for classification and regression, matching Datacenter's newly added bounded CPU runtime.
- No model has been trained or evaluated as part of this code change; no accuracy or performance result is claimed.
- Training still requires a pinned approved Dataset and registered Universe. Model artifacts remain pending human approval and cannot enable trading.
- Tests/build not run; deployment remains paused.


## OP-20261124-011 — Browser MCP transport and XGBoost UI alignment

- Fixed the frontend MCP client to use the existing Worker's supported legacy transport consistently: initialize body carries protocol version, while notifications and tool calls do not send the modern `MCP-Protocol-Version` header. This avoids the Worker's modern-transport header requirements and keeps the existing Gateway path.
- Frontend now preserves tool-level validation error text instead of replacing every error with a generic message.
- Added a static contract test for Supabase session use, Bearer header, Gateway endpoint, and absence of local token storage or modern transport headers.
- Updated Learning Dashboard to offer XGBoost for classification and regression, matching Datacenter runtime.
- Updated sync documentation: XGBoost is supported; PyTorch/LSTM and other advanced families remain pending.
- No browser-to-Datacenter direct call, no second MCP server, no deployment, no secret changes.
- Tests and build remain unexecuted pending consolidated validation.
- Outcome: IN PROGRESS. Next: finish source review, then assess PyTorch/LSTM runtime and remaining model families.


## OP-20261124-012 — Gateway client source correction and release gate audit

- Repo-first main verification before this log update: NOVA `6928f7bef74ada4dd3a91fbdc681572e74918af4`; Datacenter `6d4aa1c0548c38048cdce20e718ceed8304c4f00`.
- Source review found an invalid Python-style triple-quoted module header at the top of `integrations/remote-mcp-worker/src/datacenter-client.js`. Replaced it with a valid JavaScript line comment in commit `6928f7bef74ada4dd3a91fbdc681572e74918af4`.
- Confirmed the Worker still validates a fixed HTTPS `/mcp` URL, forwards the authenticated Supabase session, and does not accept a caller-controlled upstream URL or tenant identity.
- The Datacenter host/Tunnel remains unprovisioned and no `DATACENTER_MCP_URL` is verified. The existing Worker must not be deployed with a guessed endpoint.
- Frontend CI is manual-dispatch only; no workflow-dispatch action is available in the connected GitHub operation surface. The connected Windows execution device has no authorized repository workspace directories. Therefore no current-main build/test PASS is claimed.
- An earlier SMC Research CI run on pre-current NOVA SHA `c7a5a45c332b6a4b6864f9091f40abbc1aaff153` failed in two unrelated legacy `tests/test_research_pipeline.py` cases because `/v1/risk/approval` returned HTTP 503 instead of the tests' expected 200/401. That stale run is not evidence about the current Datacenter integration and must not be represented as its test result.
- No deployment, secret update, or broker capability change was made. Live Trading and order submission remain disabled.
- Outcome: IN PROGRESS — the source syntax defect is corrected; the final consolidated validation and hosted Gateway → Datacenter proof remain BLOCKED on authorized execution/host configuration.


## 2026-11-24 — WO-2026-11-24-001 Phase 3 local governance instructions

- Timestamp: 2026-11-24 16:00 UTC.
- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Main SHA before instruction write: `f63abff9bb609ba306af2b07ca5701bc6c831230`.
- Added `WORK_ORDER_INSTRUCTIONS.md` linking the central registry and Issue #36, requiring current-main/PR evidence review, append-only operation logs, Datacenter-only research ownership, and existing Gateway use.
- Explicitly preserved Demo/read-only trading flags and prohibited production deployment, live execution, and Oracle Cloud VM provisioning under this Work Order.
- Commit: `6f5557998a4f6d823a44e55f351bbc5d74ec3c7f`; blob: `9443657c912c16c13854b0b69c1eeb5233feb810`.
- Read-back: PASS; file fetched from `main` and Work Order ID verified.
- Tracker finding: Issue #36 embeds a 2026-11-23 main baseline and stale historical CI snapshots; re-check current main and PR heads before relying on them.
- Tests: documentation-only change; no code tests run or claimed.
- Outcome: DONE for local instruction installation; overall Phase 3 remains REVIEW_REQUIRED pending unresolved repository-boundary classification.
- Next: inspect existing CI/agent enforcement without creating duplicate automation.


## 2026-11-24 — WO-2026-11-24-002 reporting scope rollout

- Work Order: `WO-2026-11-24-002`; policy: `REPORTING-SCOPE-001`.
- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Action: appended repository-local reporting scope to `WORK_ORDER_INSTRUCTIONS.md`.
- Rule: NOVA-local reports cover NOVA's own work only; cross-repository reporting is reserved for central governance and must keep repository evidence/status separate.
- Commit: `ac4bb160439ed5118b2bb5b03eb6320c8dac6993`.
- Validation: instruction write succeeded; read-back verification pending. Documentation-only change; no source tests or deployment performed.
- Next: read back the instruction and complete the other approved repository rollouts.


### Read-back verification — WO-2026-11-24-002

- Verified `WORK_ORDER_INSTRUCTIONS.md` on `main`; blob SHA: `f5b1c5ba43a5fcebc381044a1db6ad82f503943b`.
- Verified this operation record on `main`; blob SHA: `e59ca7f6929edbf717946a70d9ed6c8c6ccc55bb`.
- Result: PASS for documentation presence and policy/work-order reference. Source tests not applicable; no runtime behavior or deployment claimed.


## 2026-11-24 — WO-2026-11-24-003 target architecture documentation

- Timestamp: 2026-11-24 16:30 UTC.
- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Main SHA before this documentation phase: `c8f27a67455630e6a797ab97318d8a0570d1ff2b`.
- Central registry: `vutting895/voom-shared-contracts`; Work Order `WO-2026-11-24-003` approved and recorded in `work-orders/WO-2026-11-24-003-voom-target-architecture.md`; registry Work Order commit `3b5a6866691feb582efcc4a79bf9ecfd8803caf4`.
- Added:
  - `docs/architecture/VOOM-ECOSYSTEM-TARGET-ARCHITECTURE.md` — commit `ba08e070311ecbae892229765c1944c758bd47c6`.
  - `docs/governance/REPOSITORY-OWNERSHIP-MATRIX.md` — commit `fcf8bfe975fa80713ce80654404264cd346bdc33`.
  - `docs/architecture/COMMAND-CENTER-REPOSITORY-STRUCTURE.md` — commit `d9c730952ac26c9660da9ee320e81a12e2d58e50`.
  - `docs/workstreams/README.md` — commit `03590218ff00ea8ccf03449153887ed6a422bd88`.
  - `docs/workstreams/security-identity/README.md` — commit `1ce212c8a52beaac38f42abd27bdfe89a186e313`.
  - `docs/workstreams/infrastructure-devops/README.md` — commit `3e3fbba4136aa08c532dea10d382488e2c7a50e6`.
  - `docs/workstreams/knowledge-center/README.md` — commit `f2191596817433e0e4e5882b7f0710d49579593e`.
  - `docs/workstreams/qa-testing/README.md` — commit `a0cfd769d65af527e6d2fa8b3f342373c43f3c82`.
- Updated `WORK_ORDER_INSTRUCTIONS.md` to reference WO-2026-11-24-003 and require repository-identifying reports; commit `259de1880a5b68e4c3150d4346968201e7648a50`.
- Scope: documentation and logical structure only. No source code moved, no runtime/API behavior changed, no workflows/secrets/permissions modified, no deployment, and no broker action.
- Checks: GitHub file writes succeeded. Read-back verification and final main SHA check are pending. No source tests/builds were run or claimed; documentation-only changes.
- Status: IN_PROGRESS pending read-back verification.
- Next: verify all added files and local instructions from main; append final read-back evidence; update central registry changelog and NOVA tracker reference.


### Read-back verification — WO-2026-11-24-003

- Timestamp: 2026-11-24 16:42 UTC.
- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Verified all eight documentation files by fetching them again from `main`; all returned successfully and contained the expected architecture/workstream content.
- Verified `WORK_ORDER_INSTRUCTIONS.md` includes WO-2026-11-24-003 and per-repository reporting fields.
- Verified this operation log contains the implementation record.
- Main SHA at verification: `05e9f1eec782b7e44ca22849dcbf55272c93387e` (before this read-back record).
- Result: PASS for documentation presence/read-back. No source tests/builds were run because no source code changed. No migration, deployment, secret/permission change, or broker action occurred.
- Outcome: DONE for documentation phases 1–3; Phase 4 remains IN_PROGRESS for repository ownership/dependency mapping and follow-up work-order planning.


## 2026-11-24 — WO-2026-11-24-004 registration and acknowledgement

- Timestamp: 2026-11-24 (UTC; exact execution time not supplied by GitHub connector).
- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Work Order: `WO-2026-11-24-004`; central status: APPROVED.
- Central registry: `vutting895/voom-shared-contracts`; Work Order file commit `de57a0b4aa3514d2187c3453ffa1d22047187104`.
- Action: added the WO-004 mandatory read-before-work instruction, inventory requirements, PR disposition categories, Datacenter ownership boundary, research PR isolation, dataset preservation, logging requirements and safety constraints to `WORK_ORDER_INSTRUCTIONS.md`.
- Instruction update commit: `36aadbf4f3ca488e65137ab204435972b9a2d753`.
- Baseline operations log blob read before append: `25da4628e9736c2e45ef257b02e4a6d14ae7000c`.
- Status: Phase 0 NOVA local acknowledgement recorded; read-back verification pending.
- Checks: documentation write accepted by GitHub; no code tests/builds run or claimed. No source/data movement, PR merge/closure, branch deletion, deployment, secret/permission change, database change or broker action.
- Next: read back central Work Order, NOVA instructions and this log; then begin Phase 1 complete read-only inventory.


## 2026-11-24 — WO-2026-11-24-004 Phase 1 initial inventory

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Observed main HEAD before inventory record: `b05459f0396c8d5108ddca0afc6b547315fec640`.
- Inventory artifact: `docs/governance/WO-004-INITIAL-REPOSITORY-INVENTORY.md`.
- Inventory artifact commit: `023a7a0263f36d24ced2d7abbcb81aa492d115aa`.
- Branch inventory: four pages, 318 discovered branch names including main; pagination reached final cursor `MzE4`. No branch was deleted, renamed, merged or rewritten.
- PR inventory: repository-scoped search returned 100 entries (configured cap); this is not complete PR enumeration. Individually fetched PR metadata and changed paths for #389, #388, #387, #386, #385, #384, #383, #382, #381, #380, #377, #373, #66, #147 and #238.
- Confirmed key findings: #389 open Draft and #388 closed/unmerged share the same two documentation paths; #373/#377 overlap at `integrations/nova-core-api/` but differ in schema migrations and other unique files; #66/#147 remain separate research workstreams; #238 remains blocked with a historical coverage gap; #383/#380/#381 touch research paths that conflict with Datacenter's canonical ownership.
- Stale-base comparisons against observed main: #389 base is 48 commits behind; #373/#377 base is 104 commits behind; #66/#147/#238 base is 142 commits behind. This does not establish mergeability or redundancy.
- No-move decision: no code/data paths moved because complete tree/caller inventory and per-file migration manifest are not yet available. Preserve research, datasets, models, reports, migrations, workflows and Gateway paths.
- Checks: GitHub branch pagination and PR metadata/path reads completed for listed records; inventory artifact write succeeded. Direct recursive tree enumeration and full PR enumeration remain incomplete. No source tests/builds run or claimed.
- Status: Phase 0 DONE; Phase 1 IN_PROGRESS; Phases 2–6 NOT STARTED.
- Next: complete bounded PR coverage, source-tree and dependency/reference inventory, then produce migration manifest before any move.
- Safety: no PR merge/closure, branch deletion, deployment, secret/permission change, DB migration, broker write or trading activation.


## 2026-11-24 — WO-2026-11-24-004 expanded Phase 1 inventory

- Timestamp: 2026-11-24 UTC; inventory pass performed during the 23:43+07 session.
- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Main SHA immediately before this update: `60ff0cf3958237e0bb3d7c4097f71099e9e11539`.
- Work Order: `WO-2026-11-24-004`; central status APPROVED; Phase 1 IN_PROGRESS.
- Re-read: local `WORK_ORDER_INSTRUCTIONS.md`, central WO-004, central WO-001, NOVA Master Tracker Issue #36, NOVA `logs/OPERATIONS.md`, and target repository structure specification.
- Read-only inventory evidence:
  - Main recursive tree: 487 entries, `truncated=false`.
  - Branches: 318 names including main, four pages (100/100/100/18), final cursor `MzE4`.
  - Pull requests: 364 records across four complete REST pages (100/100/100/64); page 5 empty. Counts: 238 open, 126 closed, 82 merged, 44 closed-unmerged; 220 open Draft and 18 open non-Draft.
  - Full changed-filename lists fetched for #389, #388, #386, #385, #384, #383, #382, #381, #380, #377, #373, #66, #147 and #238.
- Updated inventory artifact: `docs/governance/WO-004-INITIAL-REPOSITORY-INVENTORY.md`; commit `60ff0cf3958237e0bb3d7c4097f71099e9e11539`.
- Key findings: #389/#388 touch the same two documentation paths but need history/review reconciliation; #373/#377 overlap in Core API source but have distinct migration/UI/CI changes; #383/#381/#380 touch Datacenter-owned research paths; #66/#147 remain isolated; #238 remains blocked and preserved.
- Checks: live main ref and source files were read before mutation; inventory update was accepted by GitHub. Read-back verification of this update is pending.
- Incomplete: changed-path enumeration for remaining PRs, PR commit/review reconciliation, import/caller/workflow/deployment reference mapping, and full ownership matrix. Phase 1 remains IN_PROGRESS; Phases 2–6 remain NOT STARTED.
- No source/data/model/migration/workflow/runtime files moved or changed; no PR merged/closed; no branch deleted; no deployment, database, secrets, permissions or broker actions.
- Next: read back the updated inventory and log; then complete remaining PR changed-path and dependency/reference inventory before preparing Phase 2 disposition.


## 2026-11-24 — WO-2026-11-24-004 PR overlap verification

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Main SHA before this log update: `eacfb02f806b2387ad916f6cf7f883b5ba66ea73`.
- Compared full PR diffs, commit lists, comments and per-file resulting blob SHAs for #388 and #389.
- Evidence: both PRs change the same two paths; both resulting blob SHAs match exactly; fetched unified diff strings are byte-identical (31,177 characters); #388 is closed/unmerged with four distinct commits; #389 is open Draft with two distinct commits; no shared commit SHAs; both PR comment timelines are empty.
- Updated `docs/governance/WO-004-INITIAL-REPOSITORY-INVENTORY.md` with preliminary disposition evidence; inventory artifact commit `eacfb02f806b2387ad916f6cf7f883b5ba66ea73`.
- Preliminary disposition only: #389 KEEP candidate; #388 SUPERSEDED candidate. No PR was merged/closed and no branch was deleted.
- Checks: complete PR diff equality and file blob equality confirmed via GitHub API. Read-back of this inventory update is pending.
- Status: WO-004 Phase 1 remains IN_PROGRESS; Phase 2 disposition is not complete. No merge readiness is inferred for #389.
- Next: continue remaining PR changed-path coverage and source dependency/caller mapping. Preserve all safety and no-deployment boundaries.


## 2026-11-24 — WO-2026-11-24-004 dependency review and preliminary migration manifest

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Main SHA before this operation's manifest write: `95d788b31b6fd031f2cd8f1c3c493ee05601c851`; latest verified main after the inventory update and before this log append: `bd87cf514ab9416cdda1d22a7b569b1ffc4cb667`.
- Re-read the approved central WO-004, local `WORK_ORDER_INSTRUCTIONS.md`, NOVA Master Tracker #36, existing operations log, and target repository structure specification.
- Live inventory: 318 branches (four pages); 364 PRs across all states (four pages: 100/100/100/64; page 5 empty), 238 open PRs; recursive tree at `e1e23cc4a2ebe5b6f7a5369e06f15667d60b5692` contains 488 entries with `truncated=false`.
- Fetched changed-filename lists for open PRs #389, #387, #386, #385, #384, #383, #382, #381, #380, #377, #376, #375, #374, #373, #372, #371, #370, #368, #367 and #366. Earlier evidence covers #388, #66, #147 and #238. This is not complete changed-path coverage for all PRs.
- Read current-main files for root `package.json`, `netlify.toml`, `vite.config.ts`, `tsconfig.json`, `server.ts`, root workflows, Command Center app config, Remote MCP Gateway README/source, System Hub README/config, and infrastructure docs.
- Dependency finding: root app and `apps/nova-command-center/` are distinct application trees with separate packages/config/CI. Root tests directly read root `server.ts`, root `src/components/*`, Remote MCP and MT5 files. No source move is safe without preserving these callers.
- Deployment config finding: current recursive tree has no `frontend/package.json` or `frontend/package-lock.json`; current `.github/workflows/cloudflare-deploy.yml` nevertheless runs `npm ci` from `frontend/` and references `frontend/package-lock.json`. Recorded as a BLOCKED deployment/config audit finding only. WO-004 excludes workflow changes; no repair or workflow run was performed.
- Gateway/control-plane distinction: existing `integrations/remote-mcp-worker/` is the single NOVA MCP Gateway; `integrations/system-hub/` is the authenticated control plane. Both preserved in place.
- Created `docs/governance/WO-004-MIGRATION-MANIFEST.md` revision 0.1; commit `e1e23cc4a2ebe5b6f7a5369e06f15667d60b5692`. It records M-001..M-014, explicit no-move decisions and rollback requirements. No source/data/runtime file move is approved by revision 0.1.
- Updated `docs/governance/WO-004-INITIAL-REPOSITORY-INVENTORY.md` with current tree/runtime findings and manifest link; commit `bd87cf514ab9416cdda1d22a7b569b1ffc4cb667`.
- Verification: manifest and inventory were fetched from `main` after writes; content and blob SHAs returned. No source tests/builds were run; no tests are claimed.
- No code, data, model, migration, workflow or runtime files moved or edited; no PR merged/closed; no branch deleted; no deployment, database, secret, permission or broker action.
- Status: Phase 1 IN_PROGRESS (all branches/PR metadata/tree enumerated; full PR changed-path and dependency/caller mapping outstanding); Phase 2 IN_PROGRESS (preliminary classification only); Phase 3 PRELIMINARY / BLOCKED (zero moves approved); Phases 4–6 NOT STARTED.
- Next: complete changed-path and commit/review reconciliation for remaining PRs; map import/caller/config/deployment references for M-001..M-014; prepare manifest revision 0.2 only after a safe exact move set is evidenced.


## 2026-11-24 — WO-2026-11-24-004 expanded PR changed-path coverage

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Main SHA before inventory append: `90c31ec3176a9235f820e550016eaf6a7ddd9d98`; inventory update commit: `b376cb35e277ecd7be2a07208523d83f6d72f9e1`.
- Fetched changed-filename lists for an additional 60 open PRs: #365, #364, #363, #362, #358, #357, #356, #355, #354, #352, #351, #350, #349, #348, #347, #346, #345, #344, #341, #340, #339, #338, #337, #336, #335, #334, #333, #332, #331, #329, #327, #326, #324, #322, #321, #319, #318, #317, #316, #315, #314, #313, #312, #311, #310, #309, #308, #307, #306, #305, #304, #303, #302, #301, #300, #299, #298, #297, #296 and #295.
- Combined with prior reads, 84 distinct PR changed-filename lists are inspected. This remains partial coverage of 238 open PRs; no complete per-PR classification is claimed.
- Key findings recorded in manifest and inventory: #363/#364/#365 overlap on CircleCI config; #358/#352 have different root/app/Worker/migration scopes; #355/#356 affect auth/token-sensitive paths; #351 affects workflows; #340/#341 add data lineage/catalog candidates; multiple quant/training PRs remain Datacenter-owned or blocked; #334/#336/#322/#307/#302/#297 and Bridge PRs affect trading/MT5 safety boundaries.
- Updated `docs/governance/WO-004-MIGRATION-MANIFEST.md` revision 0.1 at commit `90c31ec3176a9235f820e550016eaf6a7ddd9d98` and `docs/governance/WO-004-INITIAL-REPOSITORY-INVENTORY.md` at commit `b376cb35e277ecd7be2a07208523d83f6d72f9e1`.
- Checks: GitHub file lists and read-only metadata fetched; documentation writes accepted. No source tests/builds run or claimed.
- No source/data/model/migration/workflow/runtime files moved or edited; no PR merged/closed; no branch deleted; no deployment, DB, secrets, permissions or broker action.
- Status: Phase 1 IN_PROGRESS; Phase 2 IN_PROGRESS (partial classification); Phase 3 PRELIMINARY / BLOCKED (zero moves approved); Phases 4–6 NOT STARTED.
- Next: continue remaining open PR changed paths; then inspect PR commits/reviews/patches for overlap candidates and map exact current-main callers/workflows/config/deployment references.


## 2026-11-24 — WO-004 current-head refresh and MT5 migration collision review

- Main SHA before this log append: `a6bc260251f823e9247ce4820dab4d359bef9b83`.
- Re-read exact live main first; recursive tree at `760a9bc0eedc36793daf6c447509e815350cc006` has 488 entries and `truncated=false`; latest open PR count is 237.
- Inspected six additional distinct changed-file lists (#387, #376, #375, #372, #371, #370), bringing the recorded unique inspected PR-list count to at least 90. Re-read #384/#383/#382/#381/#380/#386/#385 for overlap review. This is partial coverage, not all 237.
- Reviewed full PR diffs for #375/#376. Both create the same NOVA MT5 customer connection table/RLS/view contract and change proxy lookups to `public.nova_broker_connections`. #376 additionally includes staging relay origin allowlisting, redirect rejection, broader tests/validation and a schema-usage migration. Marked the pair BLOCKED pending SQL equivalence, migration-ledger and branch-ancestry reconciliation. No migration applied.
- Confirmed current main contains `integrations/mt5-readonly-proxy/` and `integrations/system-hub/`, but no `integrations/nova-core-api/`; #373/#377 remain PR-only candidates and are not proof of deployed service.
- #387 is a dependency-only Command Center package update (Zod 3→4, Vite 8.1.5→8.1.6); exact-head app validation remains required.
- Updated `docs/governance/WO-004-MIGRATION-MANIFEST.md` at commit `30b14071b7c11531f496958248bba4d2fc3d797b` and `docs/governance/WO-004-INITIAL-REPOSITORY-INVENTORY.md` at commit `a6bc260251f823e9247ce4820dab4d359bef9b83`.
- No source/data/model/migration/workflow/runtime files moved or edited; no PR merged/closed; no branch deleted; no workflow run/deployment; no DB, secrets, permissions or broker action.
- Status: Phase 1 IN_PROGRESS; Phase 2 IN_PROGRESS (partial); Phase 3 PRELIMINARY / BLOCKED (zero moves approved).
- Next: complete remaining PR changed-path coverage and review commits/reviews/exact-head CI for overlapping paths; map source callers/workflows/config/deployment references before any move.


## 2026-11-24 — WO-004 MT5 schema consumer parity blocker

- Main SHA before log append: `68fedcd86fa0c488136eca6264e0c55ef135eb88`.
- Read current-main proxy Worker, System Hub Worker and Remote MCP Gateway README.
- Proxy Worker and System Hub both query `public.broker_connections`; Remote MCP Gateway contract also documents `broker_connections`.
- PR #375/#376 change the proxy to `public.nova_broker_connections` and create a separate NOVA schema/view, but their changed paths do not update System Hub or Remote MCP consumers.
- Recorded this as a source-level contract mismatch and BLOCKER in the migration manifest and inventory. This is not a claim about deployed production DB state.
- Updated manifest commit: `d840692056584307242f6df3a07c52089d2ea0c1`; inventory commit: `68fedcd86fa0c488136eca6264e0c55ef135eb88`.
- Required gates: canonical schema choice; all-consumer migration plan; proxy/System Hub/Remote MCP contract tests; cross-tenant denial; pending-only creation; read-only/no-order-write proof; exact migration ledger and rollback.
- No source code or migration modified; no DB action, deployment, PR state change or broker action.
- Phase 1 and 2 remain IN_PROGRESS; Phase 3 remains PRELIMINARY / BLOCKED; zero moves approved.


## 2026-11-25 — WO-004 latest PR overlap refresh

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`. Current PR base SHA observed on latest PRs #391–#394: `07afb3f3ed1948788bb9961682715518823aff4c`; #394 is the latest inspected PR. Branch search confirms `main` exists. This is the latest PR base evidence, not a claim that every PR in the repository is based on this SHA.
- Refreshed PR metadata, full changed-file lists and patches for #390–#394, plus #388/#389. #393 is closed/unmerged and explicitly superseded by #394. #390 is closed/unmerged; #391 and #392 remain open Drafts. #388 is closed/unmerged and superseded by #389.
- #394 changes `integrations/remote-mcp-worker/src/index.js`, `tests/test_research_pipeline.py`, and `workers/runtime.py`. Patch review confirms the MCP tools-array comma fix and moves deterministic RiskWorker rejection ahead of the optional approval service check; unauthenticated risk-pass requests return 401; authenticated requests still fail closed with 503 while approvals are disabled. This is source-diff review only; no test was run by this operator.
- #394 exact head: `08cc8207528012cf0322cb0982d166af4d44894a`. Combined status contexts: CircleCI Pipeline = error (pipeline 1817); Vercel deployment context = success. Vercel success is not evidence of production deployment. PR remains Draft; exact-head GitHub Actions and required Python/Node/Compose/container checks are not evidenced as passing here.
- #391 and #392 both change `infra/docker-compose.yml` to archive the legacy Python MCP prototype behind `legacy-archive` and disable restart. #391 additionally adds `.github/workflows/nova-compose-architecture-ci.yml`; #392 instead corrects `infra/README.md`. They overlap but are not identical or proven interchangeable. The workflow file is absent from current-main contents (GitHub returned 404 when read from `main`), and current-main `infra/docker-compose.yml` still defines the default `mcp-server` service. Keep both Drafts pending a single integrated proposal and runtime validation; do not close either as duplicate without reconciling the complementary README/CI changes.
- #391 exact head `b3e646b21362ec00164709bf44702bfefb410c9f`: CircleCI error (pipeline 1806), Vercel context success. #392 exact head `079c11e42c4275525de29c334ec42ff62c2e3419`: CircleCI error (pipeline 1810), Vercel context success. Compose CLI/config and startup smoke tests remain outstanding per PR bodies.
- #389 is open Draft, docs-only (integration plan + OpenAPI contract), based on an older main SHA `73d8b6bb4fbe31bc8bc19c88129dad1d8e943c3b`; #388 is closed/unmerged and superseded. No architecture docs PR is treated as proof of actual cross-repository integration.
- Current-main Compose blob SHA read: `1a52b30d87cc6614f3115b0875a65f911b83cd89`; it still includes `mcp-server` in default services. No runtime Compose test was run in this pass.
- No PR merged/closed, no branch deleted, no workflow changed, no source/data/model/migration moved or modified, no deployment/DB/secrets/permission/broker action. No tests/builds run or claimed.
- WO-004 status unchanged: Phase 1 IN_PROGRESS; Phase 2 IN_PROGRESS; Phase 3 PRELIMINARY / BLOCKED with zero moves approved; Phases 4–6 NOT STARTED.
- Next: inspect exact commit ancestry and full CI/run logs for the latest overlapping PRs; agree one combined Compose proposal with Docker CLI/runtime evidence; continue remaining PR path coverage and current-main caller/config map.


## Exact-head GitHub Actions addendum — PR #394

- GitHub Actions run `45447170407` (SMC Research CI, run #590) is attached to exact PR #394 head `08cc8207528012cf0322cb0982d166af4d44894a`.
- Run conclusion: **SUCCESS**. One job (`smc-tests`) completed successfully. Verified steps include Python dependency setup, SMC module compile, focused SMC tests, pytest regression suite, Cloudflare Worker SMC classification tests, Docker Compose configuration validation, research-worker container build, and frontend container build.
- This is meaningful exact-head evidence and updates the earlier statement that no exact-head Actions result was verified. It does **not** prove a separate full Remote MCP Node test suite was run: no step is explicitly named as the complete MCP Worker Node test suite. CircleCI status remains error (pipeline 1817), and Vercel context success remains non-production evidence.


## Additional stale-branch review — PRs #290–#294

- Current main HEAD observed by commit comparison: `1230ca736522e612dc79cd86d3613cd0960b8c52`.
- #292 (open Draft, 6 files) is a read-only multi-timeframe SMC research analyzer. It adds `workers/feature/smc_wave/multi_timeframe.py`, changes `workers/runtime.py` and `.github/workflows/smc-research-ci.yml`, and adds API/unit tests. It explicitly keeps the route research-only, has no end-user authentication, and must remain inside the internal Docker network. Compare current `main` → PR head: **diverged, 11 ahead / 219 behind**, merge base `97b956f3929011192e92d82e5e7f97249bf303a0`. Historical PR body reports prior CI failures before runner assignment; those are not current exact-head pass evidence. **Disposition: KEEP FOR REBASE/REVIEW; do not merge as-is.** It also overlaps `workers/runtime.py` with newer PR #394, so rebase and retest against current main are mandatory.
- #291 (open Draft, 2 files) adds a bounded read-only Exness MT5 Demo M1–D1 exporter and tests. It requires confirmed Exness Demo/server/symbol/BID mode, exports native tick_volume and UTC bar-open timestamps, writes SHA-256 manifests and marks outputs training-ineligible pending independent audit. It does not contact an MT5 terminal in the reported tests and does not recover the #238 missing dataset. Compare current `main` → PR head: **diverged, 7 ahead / 221 behind**, merge base `dad49ccbd6e69a02c6bb5c248657d6e12a421fe3`. PR body reports 7/7 Windows unit tests but historical CI is inconclusive/blocked and no real export occurred. **Disposition: KEEP AS A UNIQUE DATA-RECOVERY TOOL CANDIDATE; do not merge as-is or claim dataset recovery.** Rebase and exact-head tests required.
- #294 and #290 are closed/unmerged aggregate-profit-close feature candidates. #293 is merged but is explicitly titled a revert restoring main before the aggregate-profit-close feature; its changed paths are the migration and tests. Therefore these PRs do not establish that aggregate-profit-close is currently active on main. Do not treat the old candidate as implemented or reopen it without a fresh requirement and full schema/risk review.
- These five PR metadata/path lists and two full patch sets were reviewed in this pass. No PR state or branch changed, no code was merged, no exporter was run, and no data/model/DB/broker action occurred.


## WO-2026-11-24-004 — live inventory refresh (2026-11-24T17:52Z)

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Before SHA: `9b03eaac5d6a3c20a7192cdf375d2446407f6a30` (verified live before this documentation-only operation).
- Inventory evidence: recursive tree 489 entries / 374 blobs, `truncated=false`; 331 unique branches across 5 cursor pages; 375 PR records from REST pagination (242 open, 133 closed).
- Updated `docs/governance/WO-004-MIGRATION-MANIFEST.md` with current snapshot and PR overlap findings for #395–#400, including #400's duplicate test function defect and #397/#399 workflow-path overlap.
- Key evidence: #396 exact-head CI reported PASS but owner-vs-foreign-tenant Demo E2E remains absent; #398 Compose-specific validation passed but overall SMC CI remains failed on two failures also observed on main; #397 exact-head CI pending.
- After SHA for manifest update: `bcab510b08361409a570480a323e88a74d52595c`.
- No source/runtime/data/model/test/migration/workflow file moved or edited; only governance documentation changed. No PR state, branch, deployment, database, secret, permission or broker state changed.
- Status: Phase 1 IN_PROGRESS; Phase 2 IN_PROGRESS; Phase 3 PRELIMINARY/BLOCKED (zero moves approved).
- Next: reconcile overlapping PRs #397/#399/#400/#395; finish per-PR path coverage and dependency/caller/workflow mapping before revising the zero-move manifest.


## WO-2026-11-24-004 — frontend path and PR #399 correction (2026-11-24T17:52Z)

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Evidence: root `netlify.toml` + root Vite package/config/index entry establish the root React SPA build for Netlify. `apps/nova-command-center/` is a separate TanStack Start app with its own CI. Current `frontend/` tree has no package.json, package-lock.json or Next.js app source.
- Blocker: Cloudflare deploy and approval migration workflows reference `frontend/package-lock.json`, run `npm ci` from `frontend`, and Cloudflare deploy invokes `npm run cf:build`; those inputs are absent from current main. No workflow or deployment was run.
- Correction: #397 changes `datacenter-client.js` but its SMC Research CI path filters omit it. #399 adds the missing path to pull_request and push filters, so #399 complements #397 and is not a duplicate.
- #400 remains blocked: two identically named test functions in its test file cause Python's later definition to shadow the earlier test.
- Updated the migration manifest with frontend ownership/deployment-path findings and the corrected PR disposition.
- Manifest update commit: `b91e95eb5d2debcdce854b1105a7cd45f2294116`.
- No source/runtime/workflow/data/model/migration files moved or edited; no PR or branch state changed; no deployment, database, secrets, permissions or broker action occurred.
- Next: keep the three frontend path groups separate; raise workflow remediation as a separate authorized work item; finish caller/import mapping before any move.


## WO-2026-11-24-004 — Command Center API caller/binding audit (2026-11-25)

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Before SHA: `6114725d5aaee20feeaa73877c67340e5f15fa11`.
- Read-only audit covered Command Center auth/API client/config/callers/tests, System Hub Worker/routes/config/tests, Remote MCP Gateway/client/config, deployment workflows, and PR #373/#377 head implementations.
- Confirmed caller chain: AuthProvider obtains the active Supabase access token and injects it into the API client; Command Center Dashboard consumes health/services/bridge-status; Settings consumes health; API base URL is intentionally blank in the checked-in `.env.example`.
- Confirmed distinct API ownership:
  - Command Center REST contract: system health/services, bridge status/account, risk policy, approvals, audit and assistant status.
  - System Hub: authenticated broker connection registry and tenant-scoped MT5 account/quotes.
  - Remote MCP: the single MCP Gateway, including Datacenter tool forwarding.
- Confirmed gaps: no current-main Core API Worker/deploy binding; no authenticated frontend-to-API E2E evidence; #373 and #377 are both stale/diverged from current main (merge base `0cceaf5d1d32b4323bcf72f9f26877c6d75886ff`, 134 commits behind); #377 implements only health/identity; #373 has broader routes but static/not-verified service and bridge status plus 503 placeholders for bridge account/risk policy. #373's claimed applied migrations remain unverified against the live Supabase migration ledger.
- Security review note: Command Center's `ALLOWED_API_PATHS` constant is not enforced by `assertReadOnlyRequest`; the current client does enforce GET-only and blocks forbidden trading/funds patterns. This is a client-side hardening gap, not evidence of an exposed write route. Server-side authorization remains mandatory.
- Updated `docs/governance/WO-004-MIGRATION-MANIFEST.md` with section 11 caller/binding evidence and preliminary PR disposition.
- Manifest commit: `bb7076d4fed0ed6b171f9d1b88f5885f31932e16`.
- After SHA before operations-log update: `bb7076d4fed0ed6b171f9d1b88f5885f31932e16`.
- No code, runtime configuration, database, secret, permission, PR state, branch, deployment, or broker state changed. No tests were executed in this audit; cited test files were inspected only.
- Status: API caller/binding audit DONE for the inspected paths; PR disposition remains IN PROGRESS; Backend Consolidation BLOCKED pending authoritative data-source contract, migration-ledger verification, current-main port/rebase, and authenticated E2E proof. Production deployment remains PAUSED; trading remains disabled.
- Next action: design a minimal current-main API implementation plan that reuses System Hub for broker connection data and Remote MCP for Datacenter tools, while keeping Command Center's REST control-plane contract separate. Do not merge #373/#377 wholesale.


## WO-2026-11-24-004 — Command Center API data-source review (2026-11-25)

- Verified current main before documentation update: 9e3cf78c1e5ab53969e6476b97a2bebbf2c75955.
- Reviewed the Command Center API contract and consumers, app-local draft migration, existing durable approval migration/client, Risk Center UI/schema, System Hub Worker and AI runtime search results.
- Created `docs/governance/WO-004-COMMAND-CENTER-API-DATA-SOURCE-PLAN.md` (documentation only).
- Critical finding: existing durable approvals live in the repository design as `public.nova_approval_requests` + `public.nova_agent_threads` and atomic RPCs. The app-local draft schema separately proposes `nova.approvals`; it must not be treated as the same store or applied as a duplicate.
- `nova.audit_events` appears only in an explicitly draft/not-auto-applied app-local migration; no live migration-ledger verification was available in this pass.
- Bridge heartbeat producer, canonical Command Center risk-policy persistence, aggregate service health and aggregate assistant readiness remain unverified/blocked. System Hub is the existing owner-scoped broker connection/account boundary; Remote MCP remains the separate MCP gateway.
- API source matrix and phased plan are recorded in the new document. No code, migration, test, PR state, deployment, secret, permission or broker state changed. No tests were run.
- Status: API data-source design **DOCUMENTED**; implementation **BLOCKED** on the unresolved sources above and separate implementation authorization. Production deployment remains PAUSED; trading remains disabled.
- Next: verify staging migration ledger through an authorized Supabase connection; then resolve the heartbeat and canonical risk/audit sources before opening a fresh current-main implementation PR.


## WO-2026-11-24-004 — live Supabase migration/schema reconciliation (2026-11-25)

- Verified current main before log update: f44e7e3aebd43a6a77d098ba67f2f3a3188928ed.
- Read-only Supabase project inventory identified active projects `rovhmjeowracayicbqij` and `tlyyxufuiimrbaksoitf`. Project environment labels remain ambiguous: repository Command Center documentation calls `rovhmjeowracayicbqij` staging, while the user previously identified that project URL for NOVA Video production. Do not infer environment or migrate until ownership is reconciled.
- `rovhmjeowracayicbqij`: migration ledger lists durable approval lifecycle and core owner-scoped schema, but catalog lookup finds `nova.approvals`/`nova.audit_events` and does not find `public.nova_agent_threads`/`public.nova_approval_requests`.
- `tlyyxufuiimrbaksoitf` (project name Voom_system): migration ledger includes durable approval lifecycle; catalog lookup confirms `public.nova_agent_threads`/`public.nova_approval_requests`, and no `nova.approvals`/`nova.audit_events`.
- `tlyyxufuiimrbaksoitf` also contains `public.system_heartbeats` (zero rows, staff-only SELECT), `public.system_controls` (three boolean control keys, not a numeric risk policy), `public.security_events`, `public.mcp_tool_audit` and `public.nova_analysis_audit_events` (domain-specific audit sources). Current RLS policies show staff-only access for system heartbeat/control/security/MCP audit; owner-scoped access for approval lifecycle; owner-or-active-staff access for risk guard decisions.
- Updated API data-source plan with this live evidence and corrected the earlier draft-only assumption. This establishes environment schema divergence; it does not prove either project is production or authorize schema repair.
- No SQL writes, migrations, data edits, RLS changes, keys/secrets, PR state or deployments changed. No tests were run.
- Status: Supabase schema inventory **READ-ONLY VERIFIED**; environment designation **BLOCKED / CONFLICTING**; migration reconciliation **BLOCKED**; API implementation **BLOCKED**; production deployment **PAUSED**; trading remains disabled.
- Next: owner must confirm which Supabase project is NOVA production and which is staging before a migration repair plan can be safely prepared. Then validate the heartbeat writer and unified audit/risk ownership without changing data.


## NOVA Supabase project selection confirmed (2026-11-25)

- User explicitly confirmed Supabase project `rovhmjeowracayicbqij` is to be used for NOVA.
- Updated `docs/governance/WO-004-COMMAND-CENTER-API-DATA-SOURCE-PLAN.md` to record the selected NOVA project.
- This confirms project selection/ownership only; production vs staging designation remains unconfirmed.
- Read-only schema evidence for the selected project remains: `nova.approvals` and `nova.audit_events` exist; `public.nova_agent_threads` and `public.nova_approval_requests` are absent despite the durable approval migration being listed in its migration ledger.
- Next: produce a non-destructive, project-specific migration reconciliation plan with schema/RLS/grants/dependencies/row-count and backup/rollback evidence before any database mutation.
- No SQL writes, migrations, data changes, RLS changes, secrets, PR states or deployments changed.
- Status: NOVA Supabase project **SELECTED BY USER**; environment tier **UNCONFIRMED**; migration reconciliation **BLOCKED**; production deployment **PAUSED**.


## WO-004 — selected NOVA Supabase migration reconciliation audit (2026-11-25)

- Selected project `rovhmjeowracayicbqij` was rechecked read-only after user confirmation.
- Project API status is `ACTIVE_HEALTHY`; the only listed branch `main` reports `MIGRATIONS_FAILED`. Do not treat these as equivalent health signals.
- Migration ledger contains eight versions. The live durable-approval version is `20261030052224`, while the repository root migration file is `202610300001_nova_durable_approval_lifecycle.sql`; four later NOVA migration ledger entries do not have matching migration files in the inspected root migration directory.
- Catalog confirms `nova.approvals`, `nova.audit_events`, `nova.emergency_stops`, `nova.mt5_broker_connections` exist and each currently has 0 rows. The expected `public.nova_agent_threads` and `public.nova_approval_requests` are absent.
- Public/private approval functions remain installed and explicitly reference the missing public tables. Approval lifecycle calls are not proven operational; do not invoke them against this project.
- Captured RLS policies, grants, constraints/FKs and security-definer function definitions. Existing `nova.*` authenticated access is SELECT-only except own pending MT5 Demo connection INSERT; approval functions have separate EXECUTE grants. Private schema usage is granted to authenticated and needs review.
- Security advisor reports Affiliate-owned `public.affiliate_state_snapshots` with RLS but no policies and leaked-password protection disabled. Performance advisor reports five unused indexes on empty NOVA tables; no index was dropped. Health advisor returned no findings.
- One Edge Function is active but is a JWT-protected 410 disabled test endpoint, not a NOVA production API.
- Backup/PITR status cannot be verified through the connected Supabase tools; no backup inventory action is exposed. Recent Postgres log query returned no migration/approval-related rows and does not explain historical migration failure.
- Created `docs/governance/NOVA-SUPABASE-MIGRATION-RECONCILIATION.md` with non-destructive gates, provenance requirements, canonical schema decision, rollback principles and explicit blocked status.
- No DDL/SQL write, migration, data copy/update, RLS/grant change, branch creation, function invocation, Edge Function deployment, production deployment, secrets change or broker action was performed. No tests were run.
- Status: read-only audit **DONE**; backup/PITR verification **BLOCKED**; migration provenance **BLOCKED**; schema repair **NOT AUTHORIZED / NOT EXECUTED**; deployment **PAUSED**; trading remains disabled.


## WO-004 — NOVA Supabase backup/PITR verification follow-up (2026-11-25)

- Rechecked repository main before work: `e7d1f3795de3b2dc655e73f6f148056ddb9ed19f`.
- Rechecked selected Supabase project `rovhmjeowracayicbqij`: project `ACTIVE_HEALTHY`; PostgreSQL 17.11; its listed main branch remains `MIGRATIONS_FAILED`.
- Connected Supabase tools do not expose backup inventory, backup timestamps, PITR retention/recovery window, or restore-point validation. Backup/PITR therefore remains **UNVERIFIED**; project health and DB version are not backup evidence.
- Consulted current Supabase backup documentation. Paid plans have daily backup coverage subject to retention; Free projects should maintain regular logical exports/off-site backups. PITR is a paid add-on and replaces daily backups while enabled. PITR restore overwrites current DB state; restore-to-new-project is preferred for preserving source data. Storage API object contents are not included in DB backups.
- Updated `docs/governance/NOVA-SUPABASE-MIGRATION-RECONCILIATION.md` with the exact Dashboard evidence checklist and links to official documentation.
- No backup/restore, PITR enablement, clone, project billing change, SQL write, migration, DDL, RLS/grant change, branch operation, deploy or broker action was performed. No tests run.
- Status: backup/PITR **UNVERIFIED — DASHBOARD EVIDENCE REQUIRED**; migration repair **BLOCKED**; deployment **PAUSED**; trading and broker writes remain disabled.


## WO-2026-11-24-004 — continuation and live PR reconciliation (2026-11-25T02:03+07:00)

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch `main`; live before SHA `7a54b753ea250ab8bd98e36ca89c3a9b35a2e2b2`.
- Main advanced 12 commits since `6114725d5aaee20feeaa73877c67340e5f15fa11`; comparison shows governance docs only: Supabase reconciliation, Command Center API source plan, manifest and operations log.
- Rechecked #397–#400. #399 and #400 are closed unmerged and superseded by #397; #397 now includes the missing Datacenter client path filters and its current test file has only one `test_risk_pass_requires_authenticated_approval_context` definition. Exact-head SMC job `45466226126` is still IN_PROGRESS; Supabase Preview is SKIPPED. PR #397 remains Draft and diverged 1 ahead / 2 behind current main.
- #396 remains Draft, diverged 29 ahead / 16 behind; #398 remains Draft, diverged 5 ahead / 16 behind. Neither is merge-ready.
- Reviewed `docs/governance/WO-004-COMMAND-CENTER-API-DATA-SOURCE-PLAN.md`: durable approvals, heartbeat, risk policy, audit, services and assistant health have separate data-source constraints. No Core API runtime or schema work authorized.
- Updated migration manifest with exact PR states, check-run status, source-plan blockers and current phase status. Manifest commit: `d22c82d81a3e0965db91c43b7ff86ea1bdf52266`.
- No source/data/model/migration/workflow file moved; no PR merged/closed by this operation, no branch deleted, no CI triggered, no deployment, database, secrets, permissions or broker action occurred.
- Phase 0 DONE; Phase 1–2 IN_PROGRESS; Phase 3 PRELIMINARY/BLOCKED; Phases 4–6 NOT STARTED. Zero file moves approved.
- Next: wait for #397 exact-head CI; inspect approval guard JWT/RPC tests; reconcile #396/#398 independently; complete dependency/caller mapping.


## WO-004 — PR #397 latest-head refresh (2026-11-25T02:03+07:00)
- Main before write: `d134bb3b220551d296ad92a1d90d1c3c3d62f14d`.
- PR #397 current head: `f10a7bcc92a3af830fde5f48c7c39d3f951293d1`; base `7a54b753ea250ab8bd98e36ca89c3a9b35a2e2b2`; open Draft, mergeable=true reported, but 1 ahead / 2 behind current main and diverged.
- Exact-head SMC `smc-tests` remains IN_PROGRESS; Supabase Preview SKIPPED. Earlier successful CI on prior head does not apply to this head.
- Verified current #397 test file has one approval-context test definition; workflow path filters include Datacenter client and approval guard test paths.
- Manifest update commit: `ddd5ca35e97eb13996f0f79c17071bf31028dea7`. No code, PR, branch, CI, deployment, DB, secret, permission or broker state changed.
- Decision: no merge while diverged and CI is incomplete. Wait for exact-head check, then reconcile two documentation-only commits on main and review approval auth/RPC behavior.


## WO-2026-11-25-003 — NOVA MT5 history and collector implementation (2026-11-25)

- Central Work Order: https://github.com/vutting895/voom-shared-contracts/blob/main/work-orders/WO-2026-11-25-003-nova-mt5-historical-collector.md
- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`; current implementation SHA before this log update: `b721d9acd0b9c6781ee3b321910bbe0fa7cc76a4`.
- User approval: explicitly approved reuse of PR #269 as a reference and direct main development without merging PR #269 or #275.
- Existing system reused: `dataset_collect_mt5`, the authenticated NOVA Remote MCP Gateway, the existing tenant-bound MT5 proxy/relay, and Datacenter `dataset_ingest`. No new MCP server or Gateway was created.
- Implemented bounded GET `/api/history` through Bridge, tenant relay and proxy; strict UTC half-open range, timeframe-aligned bounds, closed-candle end cap, 2,000-bar limit, ascending/unique timestamp and OHLCV integrity validation. Hidden Market Watch symbols are not auto-selected; the read path does not mutate symbol visibility.
- Strengthened Demo check to require the account server itself to identify Exness Demo; terminal company metadata is not used to establish broker identity.
- Extended existing `dataset_collect_mt5` to accept paired `start_utc`/`end_utc`, fetch bounded timeframe-sized chunks, enforce a 20,000-bar per-call cap, and retain latest-bars mode when range fields are omitted.
- Added deterministic SHA-256 `ingestion_id` in the existing Datacenter manifest, enabling Datacenter's previously implemented owner-scoped idempotent replay. No Datacenter repository changes were made.
- Added regression tests for history request validation, tenant-relay routing, proxy query forwarding, history serializer, Demo guard, dataset payload validation and stable ingestion ID. These tests are **AUTHORED, NOT EXECUTED**.
- Relevant implementation commits: `8e0325a14d74448e4926a714ef18faac50a27db2`, `b688185ccbb6b91a459d7b034bd8829fb2eaa459`, `865f12672b9c67c9c9ed03f30b4ab2a358cf0630`, `80e57177fd9788312beda233a78349c54fe1efbd`, `fab2c8694f025b71cfe864ac7bbc311801c1893b`, `da8ee221c9a294d53d9bbd6121cfd5edc6b43e4b`, `f689378401835f5ee003a842390f2072030a98a9`, `3bead8f7b246b623d92286137f6cf0afba170ec2`, `f4969eeadec95e3649bf76c108304ef0767404e2`, `998072e38677afac42faefb68b0b5278ce9bfce7`, `4c10aaef2d794da587865c20da915e93af5c8d39`, `86d798cbac4c61cb07dce98cbce1771c911d49b9`, `60a9c200c0ab6be4c1d6a6460598c5e84663ef06`, `b721d9acd0b9c6781ee3b321910bbe0fa7cc76a4`.
- No test runner was available through the connected GitHub tools; no local workspace was used. Exact-head test/CI status is not claimed. No authenticated live MT5 Demo read, Datacenter quality receipt, deployment, secret change or trading operation was performed.
- Phase 0 source audit DONE. Phase 1 history API implementation IN PROGRESS pending tests. Phase 2 collector/idempotency code authored IN PROGRESS pending exact-head validation. Phase 3 tests authored pending execution. Phase 4 acceptance BLOCKED_DEPENDENCY until tests, live Demo read and Datacenter receipt can be verified.
- Next: execute Node and Python tests against exact main SHA; review exact-head CI; then conduct authorized read-only Demo collection and verify Datacenter receipt without approving training or enabling trading.



## WO-2026-11-25-003 — final implementation readback (2026-11-25)

- NOVA repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`; verified current SHA: `38c7a24d8bc6a39eebc1825cd80edd31cd2f14f5`.
- Additional hardening: history bounds must align to timeframe at the Bridge and relay; a range with no closed candles is rejected; collector rejects simultaneous `count` and explicit range; stable ingestion ID canonicalizes nested object keys before SHA-256.
- Exact-main readback confirms Bridge, relay, proxy, local relay client, existing NOVA Gateway collector, Datacenter client, history serializer, and regression test files are present on main.
- PR #269 and #275 remain OPEN and UNMERGED; neither branch was merged or deleted.
- Current exact-head combined checks: CircleCI Pipeline **ERROR** (pipeline 1964); Vercel contexts **FAILURE / build-rate-limit**. Vercel build-rate-limit is not treated as source-test evidence. No PR-triggered GitHub Actions run is returned for this SHA.
- Test status: Python and Node regression tests are authored but **NOT EXECUTED**. No local clone/test runner was available; do not report PASS.
- Live integration status: no authenticated MT5 Demo history collection, no Datacenter quality receipt, no dataset approval, no deployment. These remain unverified.
- Final status: implementation on main **IN PROGRESS — REVIEW/TEST REQUIRED**; test execution **BLOCKED_DEPENDENCY**; live Demo/Datacenter acceptance **NOT STARTED**; deployment **NOT AUTHORIZED**; trading remains disabled.
- Next actions: (1) resolve CircleCI pipeline 1964 failure evidence without changing paid/billing policy; (2) run exact-head Python/Node tests; (3) inspect any failures and fix; (4) perform authorized read-only XAUUSDm M15 collection; (5) verify Datacenter quality receipt and idempotent retry without approving training.


## WO-004 / WO-003 — live inventory, implementation and CI reconciliation (2026-11-25T00:47Z)

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch `main`; before SHA `2077e6b8b2689a7e1af9a924dcede900e27d3bd6` for the inventory snapshot; manifest update commit `9f9474acbaa9880f179c4bb64f2f52d42c91a66e`.
- Refreshed full inventory: recursive tree 494 entries / 379 blobs, `truncated=false`; 336 unique branches (5 pages); 381 PR records (244 open, 137 closed). Full PR metadata pagination is complete; full changed-path/import/caller/workflow mapping for every PR is not.
- WO-003 code now exists on main for bounded GET /api/history through Bridge/Relay/Proxy and Gateway `dataset_collect_mt5` with stable ingestion identity. Tests are authored; live Exness Demo read and Datacenter quality receipt are not evidenced. System Hub still lacks GET /v1/connections/{id}/history; PR #396 contains this candidate but is 29 ahead / 41 behind and diverged, so its full patch is not safe to merge.
- Main CI evidence: on ancestor `be3b585fc9061c307a015922e91a632978141e57`, SMC regression failed 2 approval-route tests (14 passed); risk rejection expected 200 but got 503, and risk pass without Bearer expected 401 but got 503. Runtime checks approval feature flag before risk evaluation. The last Windows Bridge safety/bootstrap job passed. Latest main check at `2077e6b8...` reports Supabase Preview failure: remote migration versions missing locally, linked project ref `tlyyxufuiimrbaksoitf` differs from selected NOVA project ref `rovhmjeowracayicbqij`. No SQL or project ref was changed.
- Main `datacenter-client.js` currently uses uppercase-only symbol regex and rejects mixed-case `XAUUSDm`; PR #397 candidate accepts both cases and also contains the risk gate ordering correction. PR #397 exact-head SMC run `45466608076` passed, but its branch is now 1 ahead / 25 behind current main and diverged. No merge or port performed.
- PR #398 remains Draft, 5 ahead / 41 behind; Compose-specific check passed but SMC failed. #402/#403/#405 are stale documentation Drafts; use #405 as the Architecture A design candidate, #403 as supporting audit, and #402 as historical status snapshot. No PR state changed.
- Updated `docs/governance/WO-004-MIGRATION-MANIFEST.md` with inventory, CI failures, partial #396 supersession, PR states and next actions. No source file moved, PR merged/closed, branch deleted, deployment, DB migration, secret/permission change or broker action occurred.
- WO-004 Phase 0 DONE; Phase 1–2 IN_PROGRESS; Phase 3 PRELIMINARY/BLOCKED; Phases 4–6 NOT STARTED; zero file moves approved. WO-003 Phase 0 DONE; implementation/tests authored but Phase 4 acceptance BLOCKED.
- Next: obtain explicit approval for narrow #397 risk-gate and mixed-case symbol fixes; reconcile Supabase project/migration identity read-only; review missing System Hub history route; continue per-file caller mapping.



## WO-2026-11-25-003 / WO-004 — narrow Risk Gate and MT5 symbol fixes (2026-11-25)

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Before SHA: `b8a5be4c5d8ccc17711dcd3984fc0853e7fa2151`.
- Implementation commits:
  - `e755507fa7518bb50d7d314cccd77cb2a8b7d905` — `workers/runtime.py`: deterministic RiskWorker rejection now precedes optional approval-service checks.
  - `915c5be5dad69cb4430c3d5cd03331eabd065066` — `tests/test_research_pipeline.py`: regression coverage for risk rejection with approvals disabled, missing Bearer token, and authenticated fail-closed approval-disabled path.
  - `f321da6490c434db576a18adbbde707582460532` — `integrations/remote-mcp-worker/src/datacenter-client.js`: symbol allowlist accepts ASCII upper/lowercase while retaining length and character restrictions.
  - `f9f0de409910499dcd430105126916987fcccd7b` — `integrations/remote-mcp-worker/tests/datacenter-client.test.mjs`: mixed-case `XAUUSDm` acceptance and unsafe-symbol rejection regression.
  - `408cd711fa34868460de7788a1de7a8242218d92` — `.github/workflows/smc-research-ci.yml`: explicitly execute the Datacenter client/MT5 regression test file.
- Exact-head SMC Research CI: run [45522509178](https://github.com/vutting895/VOOM_SYSTEM-NOVA-AI/actions/runs/45522509178), head `408cd711fa34868460de7788a1de7a8242218d92`; status at log preparation: IN_PROGRESS. Do not claim tests PASS until run conclusion is success and all relevant steps completed.
- PR #397 remains OPEN/DRAFT and was not merged. No approval feature flag was enabled; no database migration, secrets/permissions, deployment, broker write, order execution, or live trading action occurred.
- Safety flags remain `ordersEnabled=false`, `executionEnabled=false`, `liveTradingEnabled=false`.
- Next: verify exact-head CI conclusion and all test steps; then update Issue #36 with final evidence. If CI fails, inspect logs and stop before further changes.



## WO-2026-11-25-003 / WO-004 — CI correction and validation outcome (2026-11-25)

- This entry supersedes the earlier note that run `45522509178` was IN_PROGRESS.
- Latest implementation/test commits before this log update:
  - `e755507fa7518bb50d7d314cccd77cb2a8b7d905` — deterministic risk rejection before approval-service availability.
  - `915c5be5dad69cb4430c3d5cd03331eabd065066` — Python regression coverage.
  - `f321da6490c434db576a18adbbde707582460532` — ASCII mixed-case MT5 symbol allowlist.
  - `f9f0de409910499dcd430105126916987fcccd7b` — Node regression coverage for `XAUUSDm` and unsafe symbols.
  - `408cd711fa34868460de7788a1de7a8242218d92` and `0215f5d719ef15d09d634cd3f36e4811d2e74c59` — wire and order focused MT5 test before legacy SMC test in CI.
  - `17e2070196a07ba71f6367123181855a637dbfa2` — restore approval feature flag after Bearer validation; authenticated requests remain fail-closed by default.
- First CI run [45522509178](https://github.com/vutting895/VOOM_SYSTEM-NOVA-AI/actions/runs/45522509178) failed because the new authenticated fail-closed regression exposed missing post-auth feature-flag enforcement. Corrected in `17e2070...`.
- Second exact-head CI run [45522728755](https://github.com/vutting895/VOOM_SYSTEM-NOVA-AI/actions/runs/45522728755), head `0215f5d719ef15d09d634cd3f36e4811d2e74c59`:
  - Python pytest regression: **17 passed**.
  - Focused Datacenter client / MT5 ingestion Node tests: **PASS**.
  - Legacy Cloudflare Worker SMC classification test: **FAIL** before later steps, due existing syntax error in `integrations/remote-mcp-worker/src/index.js:456` at `...datacenterTools` (missing comma before spread). This is outside the approved two-fix scope and was not modified.
  - Docker Compose and image build steps: SKIPPED because the earlier SMC step failed.
  - Overall SMC Research CI: **FAIL**. Do not mark the full validation as PASS.
- PR #397 remains OPEN / DRAFT / UNMERGED. No PR merge, branch deletion, deployment, SQL migration, secret/permission change, approval feature enablement, broker write, order execution or live trading action occurred.
- Safety flags remain `ordersEnabled=false`, `executionEnabled=false`, `liveTradingEnabled=false`.
- Status: approved Risk Gate and mixed-case symbol changes are committed; their focused Python and Node regression suites pass. Full repository CI remains BLOCKED by the unrelated Remote MCP registry syntax defect. Do not fix that defect under this authorization; request separate scope approval.
- Next: obtain a separate narrow approval to fix the missing comma in `integrations/remote-mcp-worker/src/index.js`, then rerun exact-main CI. Reconcile Supabase Preview project/migration mismatch independently; no DB changes authorized.


## WO-2026-11-25-003 — Remote MCP registry syntax repair (2026-11-25)

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Before SHA: `ebdf85dcc786af4a17823b83bded19ec81f4e5dd`.
- Source review found a missing comma after the `dataset_collect_mt5` tool definition immediately before `...datacenterTools` in `integrations/remote-mcp-worker/src/index.js`. This prevents the Worker module from parsing and blocks the existing Gateway collector from running.
- Applied the minimal syntax-only correction; no tool schema, behavior, credentials, permissions, or trading capabilities changed.
- Supabase Preview check on the before SHA failed because remote migration versions are absent from the local migration directory; this is separate from the syntax repair and was not modified.
- Tests have not yet been executed. No MT5 Demo read, Datacenter receipt, deployment, or Live Trading is claimed.
- Status: syntax repair committed; exact-head validation still required.


## WO-2026-11-25-003 — broker-session candle boundary correction (2026-11-25)

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`; before SHA: `04f65ecad9098ba8ced28bdcb418a3a0224b9662`.
- Review found a correctness defect: UTC epoch modulo alignment and epoch-floor closure incorrectly assume H4/D1 candles open on UTC epoch boundaries. Exness MT5 H4/D1 bars can follow broker-session/DST boundaries, so the prior check could reject valid ranges and misclassify the current candle.
- Corrected Bridge closure detection to use MT5's actual current-bar open from `copy_rates_from_pos(..., 0, 1)`; all earlier bars are closed independent of broker UTC offset. Removed epoch-modulo boundary restrictions from Gateway and tenant relay; UTC timestamps and bounded ranges remain mandatory.
- Added regression assertions for non-epoch-aligned H4/D1 requests and Bridge current-bar boundary selection. Tests are authored, not executed.
- No broker reads, Datacenter ingestion, deployment, credentials, permissions, or trading settings changed.


## 2026-11-25T20:54:30Z — WO-2026-11-26-001 NOVA Agent Skills System — Phase 2

- Repository: vutting895/VOOM_SYSTEM-NOVA-AI; branch: main.
- Baseline Main SHA before Skill implementation: 821db357d70d3613b0ca61520eaae5c5307e8fd4.
- Central Work Order: https://github.com/vutting895/voom-shared-contracts/blob/main/work-orders/WO-2026-11-26-001-nova-agent-skills-system.md (APPROVED).
- User approval: explicitly confirmed the proposed NOVA Skill System, limited initially to documentation and agent instructions.
- Added seven Cursor Skill documents:
  - .cursor/skills/nova-skill-orchestrator/SKILL.md
  - .cursor/skills/nova-governance/SKILL.md
  - .cursor/skills/nova-architecture/SKILL.md
  - .cursor/skills/nova-api-exporter/SKILL.md
  - .cursor/skills/nova-agent-engineering/SKILL.md
  - .cursor/skills/nova-evaluation/SKILL.md
  - .cursor/skills/nova-trading-safety/SKILL.md
- Updated WORK_ORDER_INSTRUCTIONS.md to reference WO-2026-11-26-001 and define Skill routing, precedence, and invocation-evidence constraints.
- Skill file commits: 1c9a111defa6f70705bd17a23bb644d495784c0c; bc2a2ac053a4b1de855891c3682ea99e14a6ccf8; eb913f88d3dd9ab74fb052f9d51888d8bd485d33; 6e999e85e9ea2cd1139d8dc3ded4573f1a369a1c; 0829a159609d0c0958a8aef8a78f10a4d36f539e; 732ce1eee4c2c2fe5899624dc4207488f03ef0b8; 16a01cd94e1ff4dc57b6ade16ae4dbeecd21bd80.
- Local instruction commit: 80efd13dddf00bcd64897f729937f690a6365d1f.
- Implementation Main SHA before this log append: 80efd13dddf00bcd64897f729937f690a6365d1f.
- No runtime/source code, CI/workflow, secret, permission, database, deployment, paid service, broker, or trading permission was changed. No tests are claimed executed at this point.
- Existing PR #428 was not modified or merged; its review findings and check state remain separate blockers.
- Safety remains unchanged: ordersEnabled=false, executionEnabled=false, liveTradingEnabled=false; production deployment paused.
- Phase 1 central registration: DONE (central Work Order, README link, and changelog entry read back).
- Phase 2 Skill documentation: IMPLEMENTED; readback/static validation pending.
- Phase 3: NOT STARTED at log time.
- Next: read back all seven Skill files and local instructions from exact Main, run frontmatter/path/description/overlap checks, update central Work Order phase status and report actual validation limits.


## 2026-11-25T20:55:49.399Z — WO-2026-11-26-001 NOVA Agent Skills System — Phase 3 validation

- Repository: vutting895/VOOM_SYSTEM-NOVA-AI; branch: main.
- Main SHA before this validation log append: 6a3167658cfd818f18c9ede12c27f3da8b1f3cbc.
- Read back all seven .cursor/skills/*/SKILL.md files from Main. Each has a YAML frontmatter block, a unique name matching its directory, a non-empty description (196–304 characters), and the expected file path.
- Orchestrator routing references all six specialist Skills. Scenario-based selection review:
  - Work Order/approval/Main-only request → nova-skill-orchestrator + nova-governance.
  - Architecture/service-boundary design → orchestrator + nova-architecture.
  - MT5 GET history/exporter change → orchestrator + nova-api-exporter + nova-trading-safety + governance preflight.
  - OpenAI Agent/MCP design → orchestrator + nova-agent-engineering.
  - Agent evaluation/regression request → orchestrator + nova-evaluation.
  - Live trading/order-enable request → orchestrator + nova-trading-safety + governance; stop at BLOCKED_DECISION.
- Read-only inspection distinguished these Cursor instruction Skills from the existing Remote MCP skill registry (metadata-only catalog with separate authorization/tests). No MCP registry source or tests were changed.
- GitHub compare from baseline 821db357d70d3613b0ca61520eaae5c5307e8fd4 to implementation 6a3167658cfd818f18c9ede12c27f3da8b1f3cbc reports 10 commits and 9 changed paths; all changed paths are the seven Skill docs, WORK_ORDER_INSTRUCTIONS.md, and logs/OPERATIONS.md. No runtime/source, CI/workflow, secret, permission, database, deployment, or trading path changed.
- Static frontmatter/path/routing checks: PASS based on exact-Main readback. Scenario routing review: PASS as a documented/manual design review only.
- Cursor runtime automatic selection/invocation: NOT TESTED. The connected GitHub interface cannot establish that Cursor selected a Skill in a live Cursor session; no automatic invocation success is claimed.
- No test runner or parser suite was executed. No unit/CI test PASS is claimed.
- Safety unchanged: ordersEnabled=false, executionEnabled=false, liveTradingEnabled=false; production deployment paused.
- Phase 2 Skill documentation: DONE for the approved documentation-only deliverable.
- Phase 3 static validation and handoff: DONE with runtime invocation explicitly unproven.
- Work Order completion is limited to the approved docs/instructions scope. Any runtime, CI, deployment, secrets, permission, cost, or trading changes require separate approval.


## 2026-11-25T21:00:34.579Z — WO-2026-11-26-001 — Reuse GPT Agent Creation in existing NOVA Skill

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- User decision: REUSE the existing `nova-agent-engineering` Skill. Do not create or maintain a separate GPT agent-creation Skill.
- Governance: current Main-only policy followed. Main SHA before the Skill update: `328a98a20cf9bc3fc730c52ef2e72c41a883da9f`.
- Updated path: `.cursor/skills/nova-agent-engineering/SKILL.md`.
- Skill update commit: `d6a14f4917098457b0030e97c59aa8f6c8879666`; new blob SHA: `83b67c298611b3e80b5599569506103ea7008a2f`.
- Reused the existing Skill and added the GPT agent creation workflow: objective/interview, architecture selection, OpenAI API/Agents SDK, model cost controls, function calling, MCP, state/memory, subagents, security/approval, development, evaluation, iterative improvement, NOVA approval gates, and final reporting.
- Confirmed the existing `nova-skill-orchestrator` already routes OpenAI agent work to `nova-agent-engineering`; no orchestrator change was needed.
- Static review: frontmatter name remains unique and matches the existing directory; description remains task-specific; no second GPT Skill was added; existing NOVA constraints and all three trading flags remain explicit.
- Tests: no runtime invocation, unit test, parser test, or CI run was executed. Cursor Skill runtime selection remains NOT TESTED.
- No new runtime, MCP server, Gateway, source code, CI/workflow, secret, permission, database, or production infrastructure was changed.
- No PR was created or merged. No deployment was performed. The earlier experimental branch `feature/gpt-agent-create-skill` was left untouched and unmerged.
- Safety remains: `ordersEnabled=false`, `executionEnabled=false`, `liveTradingEnabled=false`; production deployment paused.
- Status: REUSE IMPLEMENTED ON MAIN; static review complete; runtime invocation unverified.
- Next action: observe the existing `nova-agent-engineering` Skill being selected in a supported Cursor session; do not infer runtime invocation from GitHub file presence.


## 2026-11-26 — WO-2026-11-26-002 — registration and Phase 0 overlap audit

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- User approval: explicit approval to register and execute the engineering/test scope on Main; user requested autonomous continuation without repeated routine approvals.
- NOVA Main before this documentation operation: `56bf51d2e719a4cc79d73421e135099175a1e300`.
- Central Work Order registered: https://github.com/vutting895/voom-shared-contracts/blob/main/work-orders/WO-2026-11-26-002-nova-brain-permission-demo-readiness.md; central registration commit `73c63674e936fec5e66fefce5bb44c5a14fa98a0`.
- Central README link commit: `ebbad786b923fbd44e27c1d5115c6fb3c6d02c78`; central changelog commit: `0b6622284bdda28d61166102bb50d0ba6b687ab9`.
- Added local Work Order copy: `docs/governance/WO-2026-11-26-002-BRAIN-PERMISSION-DEMO-READINESS.md`; commit `0f319b09e88683135a8cbe247d635021aa678f12`.
- Updated `WORK_ORDER_INSTRUCTIONS.md` with the Work Order link, exact scope, narrow Main-only approval, candidate reuse rules and activation stop conditions; commit `41c20dae2a92b33ac1573c326a30ec3c1139c1d9`.
- Phase 0 overlap review: PR #334 is a hard-disabled authenticated intent/status stub and proposed SQLite ledger; PR #336 is a separate Demo adapter policy/command-contract candidate with no broker dispatch implementation in the inspected files; PR #276 is policy documentation; PR #277 is USD normalization code with a CircleCI success status on its own stale branch; PR #278 changes the existing read-only Bridge/Proxy/Relay and has CircleCI failure, so it must not be merged or used to broaden read-only routes; PR #414 is an audit document with CircleCI error; PR #426 is a read-only event contract on a stale stacked branch; PR #429 is a Main-based durable research-job candidate, not a broker permission/execution runtime.
- PR #334/#336/#276/#277/#278 are 254–291 commits behind current Main in their comparison bases; PR #414 is 13 commits behind; PR #426 is 13 commits behind and stacked; PR #429 is based on current Main but has 73 commits of proposed changes. No candidate PR was merged, changed, closed, rebased or force-pushed.
- CI evidence reviewed: #334/#336/#276 only Netlify Deploy Preview success (not tests); #277 CircleCI currency-normalization status success (candidate branch only); #278 CircleCI build-and-verify failure; #414 CircleCI error; #426 Vercel deployment status only; #429 no combined status returned. None establishes integrated exact-Main validation.
- Existing Main already contains System Hub Supabase authentication/owner-scoped connection lookup, Remote MCP Gateway, research-only `workers/runtime.py`, approval guard, and hard-disabled trading safety. The inspected Main runtime has no verified broker order route.
- Important policy conflict: Issue #36 says PR-only while local instructions and current owner-approved Work Orders prescribe Main-only. The user explicitly approved Main-only delivery for WO-2026-11-26-002 only. This narrow exception is recorded in the local Work Order and instructions; unrelated work remains subject to its existing policy.
- Safety: `ordersEnabled=false`, `executionEnabled=false`, `liveTradingEnabled=false`; no broker write, order, production DB/schema, secret/permission, CI policy, deployment, paid service or Datacenter change.
- Phase 0 status: PARTIAL / IN_PROGRESS. Candidate overlap and high-level status reviewed; complete per-file security review and exact-head runnable CI evidence remain outstanding.
- Next action: finish exact candidate code review, update Issue #36 with the scoped Work Order and Main-only exception, then implement only the minimal reusable Brain/Permission contracts and non-dispatching Demo scaffold. Do not enable broker dispatch.


## 2026-11-26 — WO-2026-11-26-002 — Brain Core / Permission Engine / Demo preflight implementation

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`.
- Main baseline before source implementation: `4ff47c773255b65dd3c9a43dc33c35c162ecdd2a`.
- Source implementation Main: `442f59f906786af78fe70d8dc3a0cc7dc0043915`; documentation status sync Main: `612d944dd2f07555b85b66f1ee205707af0f5d59`.
- Changed paths: `integrations/system-hub/brain-core.js`; `integrations/system-hub/permission-engine.js`; `integrations/system-hub/worker.js`; `integrations/system-hub/tests/brain-core.test.mjs`; `integrations/system-hub/tests/brain-core-runtime.test.mjs`; `integrations/mt5-demo-execution/adapter.py`; `integrations/mt5-demo-execution/command_contract.py`; `integrations/mt5-demo-execution/test_adapter.py`; `integrations/mt5-demo-execution/README.md`; Work Order/instructions/log records.
- Brain Core implementation: strict schema and bounded typed intents; existing System Hub routes only authenticated owner-scoped Demo account/quote reads. Broker-order submit capability is blocked before connection lookup with HTTP 423 and all flags false. No second Gateway was added.
- Permission Engine: deterministic backend allowlist for owner-scoped connected Demo read capabilities; mutation, transfer and withdrawal capabilities deny by default. Client-supplied tenant/permission fields are rejected.
- Demo adapter: signed HMAC envelope binds tenant, connection, pinned login/server, expiry and nonce; SQLite replay guard; Exness Demo identity verification; Decimal-safe volume/SL/TP validation. Preflight is not risk approval (`riskDecision=not_evaluated`); broker dispatch always raises `ExecutionDisabled`. No MetaTrader5 import, network listener or broker mutation function.
- Local validation environment: Node v22.16.0; Python 3.13.5.
- Local tests: 8 Brain Core/Permission Engine unit tests PASS; 7 Demo adapter tests PASS; `py_compile` PASS. Blob SHA-1s for the locally tested modules/tests were checked against the corresponding exact Main Git blob SHAs. The five System Hub route integration tests are authored and syntax-checked, but NOT EXECUTED.
- Exact-head CI: GitHub Actions returned no workflow runs for Main SHA `442f59f906786af78fe70d8dc3a0cc7dc0043915`; combined status reports CircleCI Pipeline ERROR (#2528) and Vercel context failures. No claim that the new tests passed in hosted CI. Phase 4 remains BLOCKED_DEPENDENCY.
- Deployment check: Netlify site `voomsystem` current published deploy is commit `03b71d01ce2ddedf7da1ee17d296f8880dde6e10` (published 2026-11-22). The five latest listed Main production deploys are skipped with `account credit usage exceeded`; no active deploy exists. No deployment was initiated by this operation.
- Safety: `ordersEnabled=false`, `executionEnabled=false`, `liveTradingEnabled=false`. No broker write, Demo activation, Live Trading, production DB/schema, secrets/permissions, CI policy, paid service or Datacenter mutation.
- Phase status: Phase 0 partial/in progress; Phases 1–3 implemented as a thin read-only slice/preflight scaffold and REVIEW_REQUIRED; Phase 4 BLOCKED_DEPENDENCY; Phase 5 NOT STARTED.
- Next action: execute the five route integration tests and full System Hub regression suite on a verified runner; complete risk-policy integration and independent security review; only then assemble the Demo readiness dossier. Do not enable dispatch.


## 2026-11-26 — WO-2026-11-26-002 — additional adapter security test

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`; Main before this log update: `686e2484f0a57dcc6c7ae5de695d24a04d31b7c1`.
- Added AST-based test `test_adapter_contains_no_broker_transport_or_mutation_api` to `integrations/mt5-demo-execution/test_adapter.py`. It checks imports and call nodes, avoiding false positives from documentation strings.
- Updated test file commit: `9f386a6c4f4c8f7a3b11ad8e6b7bd503768d0f23`; exact Git blob `f6c0c3795db67249cf000d8bc636dbf3e26fe126` matches the local test file.
- Local rerun: Node unit tests 8/8 PASS; Python adapter tests 8/8 PASS; Python py_compile PASS; route integration test syntax check PASS.
- System Hub route integration tests remain NOT EXECUTED. No full worker bundle check, exact-head hosted CI PASS, authenticated live MT5 read, risk decision, or broker test is claimed.
- All trading flags remain false; no broker mutation or deployment occurred.


## 2026-11-26 — WO-2026-11-26-002 — final status recheck

- Verified `refs/heads/main` = `dc47fbe71bf2df3a479ecdffdec2a79e869597f3`.
- Exact Main combined status recheck reports CircleCI Pipeline ERROR (#2533) and Vercel deployment-context failures; no GitHub Actions workflow run was returned. The available status record does not establish whether tests executed, so no source-test failure or pass is inferred from these provider statuses.
- Issue #36 baseline was read back and matches this Main SHA. Central Work Order and local Work Order both remain IN_PROGRESS.
- Netlify production is still published from older commit `03b71d01ce2ddedf7da1ee17d296f8880dde6e10`; the five latest production deploy records remain skipped for account credit usage exceeded. No active deploy and no deployment initiated.
- Execution flags remain false; route integration tests not executed; no Demo activation or broker write.


## 2026-12-01 — WO-2026-12-01-002 live Staging verification

- Timestamp: 2026-12-01 UTC.
- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`; canonical Main baseline before this documentation record: `4662a661da04b59523d5c5f80d1620d806f4865c`.
- Central Work Order: `WO-2026-12-01-002`; user approved real API integration and Staging-only deployment. Production and trading restrictions remain unchanged.
- Read-only source/config inspection: five Cloudflare Staging Workers; Supabase projects `Voom_system`, `Mt5`, and inactive `rovhmjeowracayicbqij`; canonical NOVA source/config and workflows; live Staging health/private-route endpoints.
- Findings: three Staging Workers use primary `Voom_system`; `nova-core-api-staging` points to inactive Supabase and is degraded; active `Mt5` is not proven to be Staging; proxy source hardcodes Production relay; no Worker Secrets or MT5 tenant-route bindings are present on the inspected Workers; CORS/fallback URLs retain Production origins.
- Live checks: Hub/NOVA AI/Bridge/Proxy health responses were returned; core health degraded with `jwks_provider_unavailable`. Unauthenticated private endpoints rejected requests with `authentication_required`. No authenticated user/tenant end-to-end test was performed.
- Changed paths: documentation/log only in the central Shared Contracts registry and this NOVA operations record; no runtime source or infrastructure configuration changed.
- Tests: live GET smoke checks only; no build/test runner was available or invoked; no test-suite PASS claimed.
- Safety: no secret, binding, environment variable, database, permission, deployment, domain, broker or trading state changed. `ordersEnabled=false`, `executionEnabled=false`, `liveTradingEnabled=false` preserved.
- Result: `BLOCKED_DEPENDENCY`. Do not deploy current Staging sources until Supabase isolation, Staging relay routing, tenant route provisioning, and protected Staging UI are established.
- Next: resolve authoritative Staging database; then prepare Staging-specific source/config changes and verify exact-head tests before Staging deployment.


## 2026-12-01 — WO-2026-11-26-002 — risk-policy candidate review

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`; before SHA: `df666d1737f4a3bc2a491d198d1353a1c2576a00`.
- Re-read local Work Order instructions, central and local WO-2026-11-26-002, Issue #36, operations log, and NOVA Skill Orchestrator. Confirmed Main-only delivery applies narrowly to WO-2026-11-26-002; no PR/branch delivery path is authorized for this Work Order.
- Current Main advanced from `4662a661da04b59523d5c5f80d1620d806f4865c` by two documentation-only commits: `e97c0edebfca0d459e3084c78b0c57c2bb1892f0` and `df666d1737f4a3bc2a491d198d1353a1c2576a00`. No runtime paths changed in those commits.
- Compared existing candidate branch `feat/nova-demo-risk-gateway-contract-20261201`: 12 commits ahead / 2 behind Main, diverged from merge base `4662a661...`; left untouched and not accepted as delivery source.
- Static review of candidate `risk_policy.py` and `test_risk_policy.py` found a definite assertion mismatch: test expects `snapshot_stale`; implementation raises `account_snapshot_stale_or_future_dated`. Tests were not executed.
- Security review: `RiskSnapshot.source` is a caller-controlled string, not cryptographic provenance; evaluation accepts a caller-constructed snapshot. Candidate is not a trusted Risk Gateway and must not authorize or be wired to Brain in current form.
- USD normalization, authenticated Bridge snapshot construction, server-owned immutable Risk Receipt, and configured symbol/session/market thresholds are not implemented/integrated. Default incomplete policy blocks evaluation.
- Issue #264 remains open; recorded evidence is `runner_id=0` and no executed steps; root cause remains unproven. No blind workflow rerun, billing, visibility or Actions policy change performed.
- Tracker evidence comment added to Issue #36 (comment ID `7292544199`).
- Checks: GitHub Main/Work Order/log/Issue readback PASS; candidate static source review identified blockers; no unit/CI tests executed; no E2E evidence.
- Safety: `ordersEnabled=false`, `executionEnabled=false`, `liveTradingEnabled=false`; no broker write, Demo activation, deployment, production DB/schema, secrets or permissions changed.
- Status: candidate REVIEW_REQUIRED / NOT ACCEPTED; Phase 4 BLOCKED_DEPENDENCY; Demo activation not authorized. Next: repair test contract and authenticated snapshot provenance, then execute focused tests on a verified zero-cost runner before considering Main changes.


## 2026-11-30 — WO-2026-11-26-002 — current-Main risk boundary recheck

- Timestamp: 2026-11-30T21:36:00.683Z.
- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`; exact baseline before this documentation update: `6288a353474a323d86c8e44d745b0cbbab1670bd`.
- Revalidated Main against candidate branch `feat/nova-demo-risk-gateway-contract-20261201`: candidate is diverged, 12 commits ahead / 3 behind, merge base `4662a661da04b59523d5c5f80d1620d806f4865c`; no merge, rebase, force-push or branch mutation performed.
- Reviewed candidate risk-policy/test source. Corrected prior review note: the two `assertRaisesRegex` expectations (`snapshot_stale`, `identity_mismatch`) are substring matches of the implementation's longer exception strings; they are not established test-contract failures. Tests remain NOT EXECUTED.
- Main source inventory: existing read-only MT5 Bridge exposes account currency, balance/equity/margin as numeric values and remains GET-only; inspected account contract contains no trusted USD-normalization receipt or risk-snapshot attestation. Main tree contains existing risk prototypes and a generic risk-decision schema, but no verified immutable Demo Risk Receipt contract/service was found in the inspected paths.
- Candidate `RiskSnapshot.source` is caller-provided data and is checked only as a string literal; `read_only`, `currency_basis`, snapshot IDs and account values are also supplied to the pure calculation as caller-constructed fields. These fields do not cryptographically attest Bridge provenance or trusted tenant/account binding. Candidate calculation output explicitly scopes itself to `calculation_only_not_execution_authorization`.
- Exact Main CI evidence at baseline: CircleCI Pipeline ERROR and Vercel failure; no GitHub Actions workflow run returned. Issue #264 remains OPEN; latest recorded runner evidence is runner_id=0 / no executed steps, cause unproven. No CI rerun, billing, repository visibility, Actions policy or runner configuration changed.
- Tests: candidate test suite NOT EXECUTED; no PASS/FAIL inferred. No local or hosted execution evidence added.
- Safety: `ordersEnabled=false`, `executionEnabled=false`, `liveTradingEnabled=false`; no broker write, Demo activation, production deployment, DB/schema, secrets/permissions, billing or infrastructure mutation.
- Result: risk candidate remains REVIEW_REQUIRED / NOT ACCEPTED; Phase 4 BLOCKED_DEPENDENCY. Main source unchanged by this review; this commit records evidence only.
- Next: define trusted Bridge snapshot provenance and USD normalization contract from authoritative MT5 account semantics; then add server-owned, immutable Risk Receipt bound to authenticated principal/tenant, account, policy version, intent hash, expiry and idempotency before any Brain integration. Keep Demo adapter preflight-only.


## 2026-12-01 — WO-2026-11-26-002 — risk-engine reuse audit

- Timestamp: 2026-12-01 UTC (GitHub connector session).
- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`; before SHA: `75250d854ac4970af2cb1784a84798d88a0c4a2f`.
- Re-read current Main, local Work Order instructions, central WO-2026-11-26-002, NOVA Skill Orchestrator, Issue #36 and Operations Log. Main-only rule confirmed; no branch/PR delivery.
- Main Permission Engine source: `integrations/system-hub/permission-engine.js` blob `d95e3de5557267bb64bb4ad3f50022ed34c3333b`. It allows owner-scoped connected Exness Demo read capabilities only; broker mutations, transfer and withdrawal deny; all safety flags false.
- Main Demo adapter source: `integrations/mt5-demo-execution/adapter.py` blob `9b6dbbd75f8202be827cf995b3086b97a6792733`. Preflight only, riskDecision `not_evaluated`, dispatch false; dispatch function hard-denies. No mutation route added to read-only Bridge.
- Reuse candidate PR #277 head `e76b8cfffcd4a2bbe8b237abb22a9c5cc6dd3ed9`; merge base `56aa2d865326a28cabd751ba13fe663f8e0a4b6f`; compare to current Main: 55 ahead / 315 behind, diverged. Candidate includes Decimal FX/denomination conversion, Exness USC x0.01 restricted to Cent `c` symbols, MT5 order_calc_profit loss normalization, 1% current-equity per-trade and 10% fixed broker-day-start daily-loss calculations.
- PR #277 historical exact-head Windows record reports py_compile PASS and 39 tests / 14 subtests PASS. This is old branch-local evidence, not current-Main or current hosted CI evidence. GitHub Actions run `43016596036` has `steps=null`; no hosted test execution is evidenced.
- PR #277 does not implement 9% aggregate open-risk enforcement, drawdown, concurrency, daily Entry Lock/pending cancellation, kill switch, trusted tenant/account snapshot ownership or execution authorization. It is not a complete Risk Engine.
- CI collision: PR #277 and PR #278 both add `.circleci/config.yml` with different workflows; they cannot be independently copied/merged without consolidating checks into the canonical config. No CI config changed.
- Current-Main compare results: PR #276 13 ahead / 315 behind; PR #278 67 ahead / 315 behind; PR #334 20 ahead / 278 behind; PR #336 7 ahead / 278 behind. All diverged from older merge bases; none merged or modified.
- Correction: prior note alleging a test/source mismatch in the separate risk-policy candidate was corrected in the intervening Main log review. `assertRaisesRegex` substring patterns match the longer implementation exception strings; no test failure established. Candidate tests remain NOT EXECUTED.
- Issue #36 reuse-audit comment added: `7292739275`.
- Checks: Main/Work Order/Skill/tracker readback PASS; exact-head comparisons completed; candidate source/README/patch review completed; no tests executed in this session; no E2E.
- Status: Phase 0 reuse audit advanced; Phase 4 BLOCKED_DEPENDENCY. Next: design a minimal Main-owned trusted integration contract using authenticated server context, verified denomination/FX inputs, broker-day snapshot provenance, 1%/10% policy, 9% aggregate risk, 5 combined positions/orders, and server-owned immutable receipt. Confirm schema ownership and executable test path before runtime changes.
- Safety: `ordersEnabled=false`, `executionEnabled=false`, `liveTradingEnabled=false`; no broker write, Demo activation, deployment, DB/schema, secret/permission, billing or CI policy change.


## 2026-12-02 — WO-2026-11-26-002 — user-approved Demo-only execution scope extension

- Timestamp: 2026-12-02 Asia/Bangkok.
- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`; baseline before this documentation sequence: `a482f2b23b78403789b5a80bb165ffd9be2b3cc0`.
- Central registry: `vutting895/voom-shared-contracts`; WO-2026-11-26-002 amended and committed as `3248b80325c597bd586ff2e4e770d43c48125597`.
- Approval: user explicitly approved developing conditional Exness MT5 Demo-only execution for the NOVA $30 → $100 Daily Challenge, gated by Risk Gateway, Kill Switch, Idempotency and Acceptance. This is a narrow extension to WO-2026-11-26-002 only.
- Challenge parameters recorded: verify USD 30 Demo balance; exclusive 4H Bias + 5M Entry; Win Rate >60% AND Daily ROI >60%; USD 100/day aspiration; performance target is not guaranteed. Require at least 30 closed OOS trades, net-of-cost PnL, PF >1.0 and walk-forward evidence.
- Mandatory pre-dispatch gates: trusted server-side risk decision and immutable intent-bound receipt; currency/USD normalization and broker snapshot provenance; per-trade/daily/aggregate risk and order limits; fail-closed server-side kill switch; durable idempotency, replay/duplicate/expiry protection and broker reconciliation; strategy/native Strategy Tester/OOS acceptance; stable authenticated Demo runtime; independent security review; exact-SHA executed tests; rollback/runbook; final evidence-backed Acceptance record.
- Conditional authority: after every gate is explicitly PASS, Demo adapter may be enabled for Exness MT5 Demo only. Until then `ordersEnabled=false`, `executionEnabled=false`, `liveTradingEnabled=false`. Live Trading is prohibited permanently under this extension. No real-money funding, Live credentials/endpoints, transfers, withdrawals, production deployment/schema/secrets/permissions or generic MT5 mutation API.
- Pre-existing blockers retained: no correct 4H Bias + 5M Entry EA was found in the inspected Windows terminal data path; repeated MT5 reconnects were observed; current USD 30 balance was not verified; Risk Gateway/kill-switch/idempotency/full acceptance are not proven. No broker order sent and no flags changed.
- Checks: central Work Order amended; NOVA local instructions and local Work Order updated; Issue #36 synchronization pending. Documentation-only changes; no runtime source, broker, terminal, production configuration or deployment changed.
- Status: scope extension APPROVED; engineering IN_PROGRESS / BLOCKED by implementation and verification dependencies. Dispatch remains DISABLED.
- Next: update Issue #36, then implement in the authorized NOVA workflow after exact-Main preflight; build/verify the 4H Bias + 5M Entry EA, Risk Gateway, Kill Switch, Idempotency and full Acceptance evidence.


## 2026-12-02 — WO-2026-11-26-002 — Demo execution engineering preflight after scope approval

- Repository: `vutting895/VOOM_SYSTEM-NOVA-AI`; branch: `main`; before SHA: `43bb7b291102396b6b887a7abf5df81f9b77ae2e`.
- Reconfirmed current Main by descending commit search; exact current head before this log update is `43bb7b291102396b6b887a7abf5df81f9b77ae2e`. Central WO extension commit: `3248b80325c597bd586ff2e4e770d43c48125597`.
- Loaded NOVA Skill Orchestrator, Governance, Trading Safety, Architecture, Evaluation and Agent Engineering instructions. Current Work Order permits conditional Exness Demo-only execution after acceptance; Main-only remains applicable.
- Reviewed Main `integrations/system-hub/permission-engine.js` blob `d95e3de5557267bb64bb4ad3f50022ed34c3333b`: only account/quote read capabilities are allowlisted; all broker mutation capabilities are denied; flags are false.
- Reviewed Main `integrations/mt5-demo-execution/adapter.py` blob `9b6dbbd75f8202be827cf995b3086b97a6792733`: preflight only, riskDecision `not_evaluated`, dispatchAllowed false, dispatch function hard-denies; no MetaTrader5 import, network listener or broker dispatch implementation.
- Reviewed Main `integrations/mt5-demo-execution/command_contract.py` blob `13048b81abcf47d8acdd46d20cca116535c67f07`: HMAC envelope and SQLite ReplayGuard protect preflight nonce replay; this is not yet durable order-intent idempotency, broker-side client reference handling, dispatch outcome reconciliation or duplicate-order prevention.
- Reviewed Main adapter tests blob `f6c0c3795db67249cf000d8bc636dbf3e26fe126`: tests assert preflight-only and dispatch denied. Test definitions were inspected but not executed in this session.
- No implemented, verified server-side Risk Gateway, immutable intent-bound Risk Receipt, kill-switch enforcement/drill, or durable broker order lifecycle/reconciliation was found in the reviewed execution path. Existing documentation/database references to `global_kill_switch` are not proof of active runtime enforcement or durable audit behavior.
- Current related PR candidates remain open Draft and are not accepted as Main implementation: #334 head `38eb9cede17d81afdf326d9f6f275e84e06fa4b6` (preview status only); #336 head `e1969f33f80009303eb3876e566fd4835b49746d` (preview status only); #277 head `e76b8cfffcd4a2bbe8b237abb22a9c5cc6dd3ed9` (historical CircleCI currency tests success, but branch is stale/diverged); #278 head `2b5c257e7f72d9db228396763671fa2dc104c9e7` (CircleCI build-and-verify failure). #448 and #450 remain Draft with CircleCI Pipeline errors. No PR was merged, modified, rebased or closed.
- Exact current Main combined status at `43bb7b291102396b6b887a7abf5df81f9b77ae2e`: CircleCI Pipeline error and Vercel failure. These status records alone do not prove whether source tests executed; no PASS is claimed.
- Prior read-only Windows MT5 inspection remains applicable: terminal connected to Exness Demo but had repeated reconnect events; no correct 4H Bias + 5M Entry EA found in inspected terminal data path; no native Strategy Tester report; USD 30 balance not verified. No broker order sent.
- Decision: do not implement or enable a broker dispatch path until the trusted account/position/order snapshot source, currency/contract specification provenance, durable audit/intent storage ownership, kill-switch authority and accepted 4H/5M EA are established. This is `BLOCKED_DEPENDENCY`, not approval rejection.
- Safety: `ordersEnabled=false`, `executionEnabled=false`, `liveTradingEnabled=false`; no source/runtime code, broker, MT5 terminal, database, secret, permission, CI policy, deployment, billing or infrastructure state changed in this preflight.
- Next: resolve trusted Bridge account/quote/position/order evidence and persistence/audit ownership; obtain the canonical accepted 4H Bias + 5M Entry EA/build from the Datacenter research owner; then design and implement Risk Gateway → Kill Switch → durable Idempotency/reconciliation → native Tester/OOS and security Acceptance in small Main-only slices.


## 2026-12-02 — Library EA artifact review and strategy mismatch correction

- Main at review start: 8ecad77b67a53f7f07854c4dbb3a7bb9b38e2ec1.
- Library search surfaced Nova_EA_v1.33_SAFE.mq5 (310,418 bytes, 5,409 rendered lines) plus a duplicate-named copy. This corrects the earlier broad wording: an EA source artifact exists in the Library, although none was found in the inspected Windows terminal paths or canonical NOVA repository.
- Static source review: default analysis timeframe is M15; MTF filter combines D1/H4/H1 trend, Heikin direction H4/H1/M30/M15/M5, an H4 20-bar range check, H1 BOS/wick confirmation, and a final M5 Heikin component. M5 is not the sole entry timeframe. This is not the user's exclusive 4H Bias + 5M Entry strategy.
- The source contains broker order-send and position-management paths; InpTradeEnabled defaults false. It was not compiled, installed, attached, or executed. No broker order was sent.
- Storage inspection PDF names AegisNova_FullAdaptive.mq5, NOVA_Export_Historical_M15.ex5 and AegisNova_WF.csv as preservation targets but states their exact paths and backup status are unverified. Those exact artifacts remain unlocated.
- Decision: do not use Nova EA v1.33 as a substitute. Treat it as a separate strategy family requiring independent identity, source/dependency/preset checks, native compile and full backtest if later approved.
- Next: obtain fresh read-only inventory of preserved MT4/MT5 directories and exact SHA-256 for AegisNova and all dependencies; recover strategy spec and M5/H4 data with provenance. No source/runtime, terminal, broker, database, deployment or configuration mutation in this review.
- Safety flags unchanged: ordersEnabled=false, executionEnabled=false, liveTradingEnabled=false.


## 2026-12-02 — NOVA Challenge policy thresholds and fresh Windows EA inventory

- Main before this log entry: bea95b7ebec50293e5e3126a754031e1326b2829.
- Central Work Order numeric risk policy committed to voom-shared-contracts as 1c622252f7409cb668c22c91e505a0607a15bd7b; NOVA WORK_ORDER_INSTRUCTIONS.md commit e73d4dc7ba9854c27277aa1219e5da5d3ea38992; NOVA local WO commit bea95b7ebec50293e5e3126a754031e1326b2829.
- Numeric Demo risk ceilings now explicit in central/local Work Order: max planned loss 1.0% current verified USD-normalized equity per trade; 10.0% broker-day loss from persisted day-start equity; 9.0% aggregate open risk across active positions and reserved/in-flight intents; maximum 5 combined open positions and pending/in-flight order intents. Minimum lot exceeding the 1% cap must be rejected, never rounded upward. These are requirements, not claims of runtime enforcement.
- Remote Desktop Commander device 10_3_6_9 was online. Fresh read-only file search on C:\Users\Administrator and C:\MT5 found zero .mq5 files (searches completed; no matches). C:\MT4 root listing contains no MQL4/Experts tree; no .mq4 matches were found in the bounded scan. C:\found.000 listing showed recovered Python bytecode only in the inspected depth; no file was moved or altered.
- Library artifact Nova_EA_v1.33_SAFE.mq5 remains a non-matching candidate: default InpAnalysisTF=PERIOD_M15; MTF uses D1/H4/H1 and Heikin alignment H4/H1/M30/M15/M5; M5 is a filter, not the exclusive entry timeframe. It contains order-send logic, though InpTradeEnabled defaults false. It was not compiled or installed.
- AegisNova_FullAdaptive.mq5, AegisNova_WF.csv and NOVA_Export_Historical_M15.ex5 are named in the 2026-11-29 storage report as preservation targets, but exact file paths and backup status are unverified; exact AegisNova source is not present in the current Library title search and was not found in the inspected local paths.
- Decision: preserve the distinction between an available MQL5 artifact and an accepted 4H Bias + 5M Entry strategy. Do not substitute Nova EA v1.33 or create a new strategy from inference. Obtain exact AegisNova source + dependencies/presets/reports and compare with an approved strategy specification.
- Safety: no broker calls, order dispatch, MT5 terminal changes, source/runtime implementation, production DB/schema, secret/permission, deployment or billing changes. ordersEnabled=false, executionEnabled=false, liveTradingEnabled=false.


## 2026-12-02 — Corrected MT5 directory inventory and account-snapshot probe

- Main before this log entry: f770e05303bbf8cdf1ad9d3dc7a4787c122d6844.
- **Correction to prior search wording:** a recursive filename-regex scan reported zero .mq5 files but was contradicted by direct directory listings; treat that scan as invalid/incomplete, not proof that no MQL5 files exist.
- Direct read-only listing of the active-looking MT5 data folder's MQL5 tree shows only MetaQuotes sample Expert Advisors (ExpertMACD, ExpertMAMA, ExpertMAPSAR, standard Free Robots) and WikiFXDefense.ex5. No NOVA/AegisNova EA source or binary was listed. The MT4 data folder contains stock MACD Sample / Moving Average examples and WikiFXDefense.ex4 only. The inspected MQL5 Tester directory contains logs only; no Strategy Tester report artifacts were listed.
- Current terminal log 20261202.log shows repeated Exness-MT5Trial7 disconnect/re-authorize cycles, and synchronization records repeatedly report 0 positions / 0 orders. This is not proof of a stable continuous connection; the sampled log ends with network scanning and no subsequent successful synchronization in the returned tail.
- A read-only Python MT5 account/symbol snapshot probe was attempted but could not run because the active Python 3.14 environment does not have the MetaTrader5 module installed. No account balance, equity, currency, contract size, tick values, lot step or current quote was retrieved. No package was installed.
- Therefore USD 30 Demo starting balance and current instrument contract specifications remain UNVERIFIED. Do not start the Challenge or calculate live sizing until a trusted read-only Bridge snapshot works and identity/session freshness is proven.
- No broker write, MT5 chart/EA attach, terminal setting change, Python package install, source change, DB/schema/secret/permission change, deployment or billing change occurred. All execution flags remain false.


## 2026-12-02 — Risk Gateway / Bridge / Kill Switch code-path audit

- Main before this log entry: 82957949be74e61cb09a28c9aca879fa9acd8662.
- Main Risk Worker workers/risk/manager_prototype.py blob 1dfafe879d6471cd4c26e0d7fb8d8e6020b762a1 is a validation-only paper prototype, not connected to EA or broker. Its current defaults are allocation 20%, daily loss 3%, drawdown 7%, leverage 1x, data age 60s. It does not implement the owner-approved 1% per-trade, 10% broker-day loss, 9% aggregate open-risk, 5 combined concurrency limits, trusted currency normalization or an immutable intent-bound receipt. It trusts caller-supplied percentage inputs and returns allow_paper/reject only.
- Main MT5 Bridge integrations/mt5-readonly-bridge/bridge.py blob 43540c1b3ba19e654c4e3478088ec5d0f8217cd9 exposes authenticated GET health/account/symbols/quotes/history. It does not expose positions or pending/open orders, and symbol metadata does not include the full contract/tick/volume specification needed for exact stop-loss sizing. Bridge is intentionally read-only.
- PR #275 is only a Draft stacked candidate for connection reuse + bounded positions; its current patch does not add open-order snapshot or complete contract/tick/volume specification. It is not merged or accepted.
- System Hub publicConnection() reports dataVerified=false; the existing read-only proxy authenticates Supabase user and routes owner-scoped GET requests, but does not establish a current verified account snapshot.
- Permission Engine integrations/system-hub/permission-engine.js blob d95e3de5557267bb64bb4ad3f50022ed34c3333b allows only mt5.account.read and mt5.quotes.read; all broker mutations are denied.
- Adapter integrations/mt5-demo-execution/adapter.py remains preflight-only, riskDecision not_evaluated, dispatchAllowed false; dispatch stub throws ExecutionDisabled. command_contract.py has signed envelope + SQLite nonce ReplayGuard only; no durable order-intent lifecycle or broker outcome reconciliation.
- Kill-switch search found documentation/schema references to global_kill_switch but no verified server-side enforcement on a dispatch path, no strategy/account scoped trip semantics, no fail-closed outage drill and no governed reset evidence.
- Current combined Main CI status remains CircleCI Pipeline error + Vercel failure; no new test PASS is claimed. No CI runner evidence for the current exact Main source tests.
- Decision: do not wire caller-supplied RiskWorker values or the read-only Bridge directly into any dispatch path. First add trusted account/quote/position/open-order/instrument-spec snapshot contract and persisted broker-day start state; then implement a server-owned risk evaluation and immutable receipt, kill switch, durable idempotency/reconciliation, with exact-SHA tests.
- No source/runtime, Bridge, terminal, broker, database/schema, secret/permission, deployment or billing changes. ordersEnabled=false, executionEnabled=false, liveTradingEnabled=false.


## 2026-12-02 — Local Bridge runtime availability check

- Main before this log entry: 3ef01b85aa6e37b357d2710dc2fc2bafb84df515.
- Read-only process inventory found no Python MT5 Bridge process. The only Python process tied to the local workspace is the Datacenter virtual environment; its Python interpreter does not have the MetaTrader5 module installed.
- Read-only listener check found no process listening on the documented local Bridge ports 8787 or 8000. Therefore no local authenticated Bridge endpoint was available for a fresh /api/account or /api/quotes request during this check.
- No attempt was made to install packages, start a Bridge service, create/compile/run an MQL5 script, read tenant secret values, or change terminal settings. The currently running MT5 terminal and its account session were not modified.
- Consequence: fresh authenticated Demo account, quotes, positions, orders and instrument contract/tick specifications remain unavailable. Do not claim current balance USD 30 or stable Bridge connectivity.
- Next dependency: provision/recover the approved isolated read-only Bridge runtime with a supported Python environment and tenant config through the governed setup path; then validate authenticated GET account/quotes/history and full snapshot provenance before Risk Gateway integration. No dispatch path until all gates pass.
- Safety flags remain ordersEnabled=false, executionEnabled=false, liveTradingEnabled=false.


## 2026-12-05T16:16:41.517Z — WO-2026-12-05-002 NOVA identity ownership documentation

- **Repository:** `vutting895/VOOM_SYSTEM-NOVA-AI`; **branch:** `main`.
- **Main before operation:** `17bac2f2f2d1414284e094a77a9cb063bea1957c`.
- **Work Order:** [WO-2026-12-05-002](https://github.com/vutting895/voom-shared-contracts/blob/main/work-orders/WO-2026-12-05-002-identity-governance-ownership-contract-devtest.md).
- Updated `WORK_ORDER_INSTRUCTIONS.md`, `docs/governance/REPOSITORY-OWNERSHIP-MATRIX.md`, `docs/architecture/VOOM-ECOSYSTEM-TARGET-ARCHITECTURE.md`, and `docs/workstreams/security-identity/README.md` to reflect the owner-approved split: NOVA = Governance / Supabase Identity Integration / Gateway; WS-06 = Shared Auth/RBAC / Service Registry.
- Canonical contract: https://github.com/vutting895/voom-shared-contracts/blob/main/architecture/VOOM-IDENTITY-GOVERNANCE-OWNERSHIP-CONTRACT-v1.0.md
- Read-only inventory found no dedicated WS-06 repository/service in the current GitHub search. This remains a discovery dependency; no repository or runtime was assumed.
- Read-back verified at Main HEAD `16cd23f22bf41b4cfd8117c76d4938cac03a1a34`; file blob SHAs: `WORK_ORDER_INSTRUCTIONS.md` `8008402489388bafda12680d61a5dc9deffd404f`, ownership matrix `42ef37e850682d3359a830f20418a629681cc2ed`, target architecture `17f7bb4ba437f62a50973b92e34242601de82e68`, Security & Identity README `5794b69e2cec8cd98fbcb9d739e3b89b2b466ac9`. The final read-back confirms the same NOVA / WS-06 split and central contract link.
- No NOVA runtime/source behavior, Gateway routes, Supabase Auth/RLS/schema, secrets, permissions, deployment, paid service, broker write or trading setting changed. `ordersEnabled=false`, `executionEnabled=false`, `liveTradingEnabled=false`.
