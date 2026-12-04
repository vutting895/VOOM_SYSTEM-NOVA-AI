# FMP Readiness Audit — Free-Tier License Gate

**Date:** 2026-12-05  
**Repository:** `vutting895/VOOM_SYSTEM-NOVA-AI`  
**Baseline:** `main` at `17bac2f2f2d1414284e094a77a9cb063bea1957c`  
**Branch:** `docs/fmp-free-tier-license-gate-20261205`  
**Status:** **BLOCKED — Free individual plan is incompatible with the approved NOVA/VOOM organizational and autonomous-ML scope.**  
**Change class:** Documentation only. No runtime integration, API calls, credentials, database changes, deployment, or trading changes.

## 1. Executive finding

The FMP Basic plan is advertised as free and includes 250 API calls per day, End-of-Day historical data, profile/reference data, and access to 150+ endpoints. The pricing page also states a 500 MB trailing-30-day bandwidth limit for Free. These are product/technical limits, not a grant of organizational, commercial, redistribution, or AI/ML-training rights.

FMP's current Terms of Service and incorporated policies were updated/effective November 17, 2026. The individual/personal plan is limited to an individual's own personal, non-business, non-commercial use. Use on behalf of or for the benefit of a company, business, organization, product, or service requires a separate commercial or enterprise agreement.

The Acceptable Data Use Policy defines Commercial Use broadly, including using FMP data to develop, train, test, validate, operate, maintain, or improve a product, service, application, model, algorithm, dataset, report, or other offering for another person or entity. It also restricts making FMP data or derived outputs available to others.

The AI Use Policy further prohibits using FMP data to train, fine-tune, pre-train, benchmark, evaluate, calibrate, or otherwise develop or improve AI/ML models, datasets, or systems. The limited AI allowance is for an individual's own personal, non-commercial analysis only and does not authorize organizational or customer-facing use.

**Therefore, the approved combination — full NOVA/VOOM ecosystem scope + Free Tier only + autonomous research/model learning — cannot lawfully be implemented using an ordinary FMP individual Basic account under the published terms reviewed here.** Do not infer that a free API key, accessible endpoint, or 250-call quota grants these rights.

## 2. Evidence reviewed

1. FMP Terms of Service, effective November 17, 2026:  
   https://site.financialmodelingprep.com/terms-of-service
2. FMP Pricing Plans:  
   https://site.financialmodelingprep.com/pricing-plans
3. FMP Developer Pricing:  
   https://site.financialmodelingprep.com/developer/docs/pricing
4. FMP FAQs:  
   https://site.financialmodelingprep.com/faqs

Relevant published statements:
- Basic: $0/month, 250 calls/day, EOD historical data, profile/reference data, 150+ endpoints.
- Basic does not include real-time data.
- The pricing page states Free bandwidth of 500 MB per trailing 30 days.
- Displaying or redistributing FMP data requires a specific Data Display and Licensing Agreement.
- Individual-plan terms restrict use to personal, non-business, non-commercial purposes.
- The AI policy prohibits AI/ML model development or improvement using FMP data, except for the narrowly scoped personal, non-commercial analysis allowance.

This is a policy/contract readiness review, not legal advice. Obtain written confirmation from FMP for any proposed organizational use.

## 3. Decision matrix

| Proposed use | Basic individual plan | Decision |
|---|---:|---|
| Personal exploration by an individual | Permitted within plan terms | Not the NOVA/VOOM use case |
| Internal NOVA/VOOM business research | Not permitted under personal terms | BLOCKED |
| Shared VOOM Brain ingestion / caching | Not permitted under personal terms | BLOCKED |
| Training or improving XGBoost/LSTM/other ML models | Prohibited by AI Use Policy | BLOCKED |
| Customer-facing analytics, reports, signals, or derived insights | Commercial/redistribution restrictions apply | BLOCKED |
| Public display or redistribution of FMP data | Requires specific agreement | BLOCKED |
| Endpoint discovery from public documentation without using data | Documentation review only | ALLOWED |
| Integration architecture using synthetic fixtures and no FMP data | No FMP data use | ALLOWED, subject to normal project controls |

## 4. Required gate to use FMP for NOVA/VOOM

Do not create or use an FMP API key for the organizational workflow unless all required items are satisfied:

- FMP provides written commercial/enterprise authorization covering the exact legal entity and intended use.
- Written terms explicitly address internal organizational use, autonomous collection, storage/cache duration, derived analytics, AI/ML training and evaluation, model outputs, and customer-facing display/redistribution.
- Any exchange or third-party market-data licensing requirements are identified and satisfied.
- Commercial plan price and usage limits are disclosed and approved. The current user instruction remains **$0 / no paid plan**, so a paid agreement is not authorized.
- Security, retention, deletion, and provenance controls are documented.

A generic support reply or a personal API key is not sufficient unless it expressly grants the rights above.

## 5. Safe implementation path under the current $0 constraint

1. Keep the provider architecture vendor-neutral. Define a data-provider contract, normalized schema, source provenance, quota interface, health checks, and policy metadata without connecting to FMP.
2. Use synthetic fixtures for adapter contract tests. Do not seed tests with copied FMP data.
3. Evaluate alternative public/open data sources one by one. For each source, record its license, commercial-use rights, AI/ML training rights, redistribution/display rights, attribution, rate limits, coverage, latency, and retention restrictions before integration.
4. Keep MT5/Exness read-only data as the authority for broker-specific XAUUSDm prices, spreads, sessions, and execution-side backtests. Do not substitute GCUSD or other reference instruments for XAUUSDm.
5. Permit research/model-learning workflows only on datasets whose licenses explicitly allow the intended organizational and AI/ML use.
6. Keep all candidate models quarantined until data-license checks, leakage checks, OOS/WFO tests, and human approval pass.

## 6. Safety boundaries

- `ordersEnabled=false`
- `executionEnabled=false`
- `liveTradingEnabled=false`
- No broker order path or execution integration.
- No production deployment, production database mutation, or production secret change.
- No billing activation or paid subscription.
- No FMP credential stored in repository, frontend, CI logs, or chat.
- No automatic merge; this documentation change remains in a development branch and a Draft PR.

## 7. Phase 0 result and next actions

**Phase 0 — FMP Readiness Audit: BLOCKED for actual FMP data usage.**

Completed:
- Reviewed current public pricing and terms.
- Identified the conflict between Free individual-plan rights and the approved organizational/autonomous-ML scope.
- Recorded a safe, license-first alternative path.

Not completed:
- No FMP account or API key verification.
- No authenticated endpoint test.
- No FMP data ingestion.
- No commercial license request or approval.
- No runtime implementation.

Next:
1. Keep FMP disabled for NOVA/VOOM.
2. Build only the provider-neutral contract and synthetic-fixture tests if implementation proceeds.
3. Shortlist alternative data sources with explicit $0 organizational and AI/ML rights.
4. Reopen FMP integration only after written licensing approval and a separate cost decision.

## 8. Change log

- 2026-12-05: Initial license/readiness gate added after reviewing FMP's November 17, 2026 terms and current pricing page.
