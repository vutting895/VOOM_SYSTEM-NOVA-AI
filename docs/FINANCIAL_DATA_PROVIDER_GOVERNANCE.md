# Financial Data Provider Governance Contract

**Date:** 2026-12-05  
**Status:** Design baseline — documentation only  
**Applies to:** NOVA Trading / QuantLab and future VOOM Brain Data Gateway integrations  
**Parent branch:** `docs/fmp-free-tier-license-gate-20261205`  
**Baseline main:** `17bac2f2f2d1414284e094a77a9cb063bea1957c`

## 1. Purpose

Define a vendor-neutral provider contract that allows NOVA/VOOM to ingest only datasets whose licenses and technical characteristics permit the exact intended use. The contract must prevent an apparently free API from being treated as automatically free for organizational use, model training, storage, or redistribution.

This contract does not enable FMP. FMP Basic individual-plan use remains blocked for organizational NOVA/VOOM workflows and AI/ML model development unless FMP grants separate written rights.

## 2. Mandatory provider approval record

Every provider and, where necessary, every dataset/series must have a versioned approval record with:

- provider_id, dataset_id, dataset/series identifier, and canonical source URL
- legal entity / account owner and plan type
- source license name, license URL, effective date, and captured review date
- organizational/internal business use: allow / deny / unknown
- commercial use: allow / deny / unknown
- AI/ML training, fine-tuning, evaluation, and benchmarking: allow / deny / unknown
- derived feature/model output use: allow / deny / unknown
- customer-facing display and redistribution: allow / deny / unknown
- caching, storage, retention, and deletion requirements
- attribution and notice requirements
- rate limits, quotas, coverage, time resolution, latency, and history range
- third-party / exchange pass-through restrictions
- approval owner, reviewer, evidence links, and expiry/re-review date

Unknown is not permission. Any required permission marked unknown or deny blocks ingestion for that purpose.

## 3. Provider state machine

`discovered → terms_review → approved_internal → approved_ml → approved_display`

Alternative terminal states: `blocked`, `expired`, `revoked`.

Approval is purpose-specific. `approved_internal` does not imply `approved_ml` or `approved_display`. A provider may be approved for one dataset and blocked for another. Approval expiry or a material terms change moves the source to `expired` until re-reviewed.

## 4. Runtime enforcement

Before any request or data use:

1. Resolve the provider and dataset approval record.
2. Check the requested purpose: `research_internal`, `model_train`, `model_evaluate`, `customer_display`, or `redistribution`.
3. Check license state and expiry.
4. Check plan entitlement, quota, bandwidth, and endpoint availability.
5. Enforce retention/cache rules and source-specific attribution.
6. Record request metadata and provenance without logging credentials or unnecessary payloads.
7. Fail closed if any check is missing, expired, or denied.

The runtime must not infer permission from HTTP 200, API-key validity, a free price label, public accessibility, or endpoint presence in documentation.

## 5. Canonical data provenance

Every normalized record or immutable dataset manifest must retain:

- provider_id and dataset_id
- original instrument/series identifier
- source timestamp and retrieval timestamp in UTC
- timezone/session convention
- units, currency, adjustment methodology, and instrument type
- source/license approval record version
- normalization schema version
- content checksum where storage is licensed
- quality warnings, gaps, duplicates, and stale status

Do not merge records from different instruments or feeds solely because their display symbols look similar. Preserve raw-source identity and adjustment semantics.

## 6. Initial provider disposition

| Source | Potential role | Current disposition |
|---|---|---|
| FMP Basic individual plan | Financial market data | BLOCKED for NOVA/VOOM business and AI/ML use under published individual terms |
| FRED API | Macro series | BLOCKED for ML training, caching/archiving, and non-personal use under current API terms; third-party series also require owner permission |
| World Bank Data Catalog datasets explicitly licensed CC BY 4.0 | Macro/development indicators | CANDIDATE; review the specific dataset license and attribution before use. CC BY 4.0 permits reuse for any purpose, including commercial, subject to its terms |
| EIA Open Data API | Energy statistics | CANDIDATE for analysis; verify the exact data series and AI/ML/storage rights before model use |
| MT5 / Exness read-only export | Broker-specific instruments and account-market context | Existing NOVA source path; retain broker symbol, feed, session, and timestamp semantics; no order path |
| Existing Binance public OHLCV prototype | Crypto research | Existing prototype only; separately review current exchange terms, retention, ML and redistribution rights before productionizing |

### Source evidence

- FMP terms and policies: https://site.financialmodelingprep.com/terms-of-service
- FRED API Terms: https://fred.stlouisfed.org/docs/api/terms_of_use.html
- FRED service terms: https://fred.stlouisfed.org/legal/terms/
- World Bank open data licenses: https://datacatalog.worldbank.org/public-licenses
- World Bank API terms: https://www.worldbank.org/ext/en/legal/terms-conditions
- EIA API terms: https://www.eia.gov/opendata/terms-of-service.php

Notes:
- FRED's API terms explicitly prohibit use in connection with development or training of software/ML/AI, and restrict caching/archiving; series may also be owned by third parties.
- World Bank CC BY 4.0 is dataset-specific. Other World Bank materials and APIs can have different restrictions.
- EIA is a candidate, not an approved ML-training source. Obtain a series-level determination before ingestion.
- Binance's current legal terms have not been reviewed in this audit; do not treat its public endpoint as a license grant.

## 7. Instrument authority for NOVA

- MT5/Exness read-only data remains authoritative for broker-specific XAUUSDm prices, spreads, sessions, and backtest fills.
- A commodity benchmark such as GCUSD is a separate instrument and may be used only as a separately labeled research feature after timestamp alignment and basis analysis.
- Daily macro observations must not be represented as intraday values. Respect publication timestamps, revisions, and availability times to prevent look-ahead leakage.
- A provider's data may support context or features only if the license permits that purpose; it cannot override deterministic risk controls.

## 8. Zero-cost and security controls

- No paid plan, trial that converts to paid, billing enablement, or unapproved subscription.
- No credentials in Git, frontend bundles, logs, issue comments, or chat.
- No API call before source approval.
- Quota and bandwidth are enforced centrally; no multi-account or key rotation to evade limits.
- No production secrets, database migrations, deployment, or broker-write capability in this design phase.
- Keep `ordersEnabled=false`, `executionEnabled=false`, and `liveTradingEnabled=false`.

## 9. Acceptance tests for a future implementation

- Unknown or expired license state blocks the request.
- FMP Basic individual account is blocked for `research_internal`, `model_train`, `model_evaluate`, and customer-facing purposes.
- FRED is blocked for ML and cache/archive purposes under the reviewed terms.
- A World Bank dataset is not approved solely because its provider is World Bank; the exact dataset license and attribution must be present.
- EIA is not approved for ML until series-level rights are verified.
- A model-training request is rejected if the provider approval lacks explicit `model_train=allow`.
- Customer display is rejected unless display/redistribution rights are explicit.
- Quota exhaustion, stale data, provider outage, and malformed data fail closed without falling back to an unapproved source.
- All accepted records preserve provenance and instrument identity.
- No code path can create, modify, cancel, or close broker orders.

## 10. Next implementation sequence

1. Build the provider approval schema and pure policy evaluator using synthetic fixtures only.
2. Add unit tests for allow/deny/unknown, expiry, purpose mismatch, quota exhaustion, and provider outage.
3. Add a World Bank CC BY dataset candidate only after selecting an exact series and documenting attribution.
4. Perform an EIA series-level license review before adding any energy dataset.
5. Reassess FMP only after written commercial/enterprise rights and a separate cost approval. Under the current $0-only constraint, keep it disabled.
