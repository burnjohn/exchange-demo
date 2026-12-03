# Review: traffic charts v2

## Round 1/3 (base 3053274, head d62177a) — FIX NEEDED

No Must findings; every AC (AC-1 … AC-30) is done with evidence. Hard rules hold: no existing golden snapshot
changed, no baseline growth, owned paths OK, `wins` defined once in `MetricRegistry`, dimensions allow-listed,
scope from the actor, concentration only for the exchange.

| # | Severity | Finding | Where |
|---|---|---|---|
| 1 | Should | "Company and side" keeps by-company rows with `companyId: null` (company-less accounts); picking one sends no company and silently shows the whole exchange | `ui/src/stores/traffic.js:63-69` |
| 2 | Should | No test for the AC-4 edge case: a both-sided company with a different manager on each side → only that manager's accounts count | `backend/tests/Feature/Reporting/TrafficTest.php:183-192`, `Concerns/SeedsTraffic.php:63,66` |
| 3 | Should | The top-5 sentence says "the 4 largest buyers" when a company-less account is in the top 5, though the share is of 5 | `RunTraffic.php:349-354`, `ui/src/reports/traffic.js` `concentrationView` |
| 4 | Consider | "Other (1 countries)" plural | `ui/src/reports/traffic.js:374` |
| 5 | Consider | Concentration queries call the store without `AccessPolicy::authorize` (guarded only by `isExchange()`) | `RunTraffic.php:335-336` |
| 6 | Consider | AC-25 text allows `img`/`table`; the heatmap is `role="grid"` (justified in DECISIONS) | `HourHeatmap.vue:6` |
| 7 | Consider | Concentration card month labels crowd; "Nov 2026" clipped at 1440 px | `screens-exchange-traffic--all-1440.png` |
| 8 | Consider | AC-17 impressions reconciliation has no unpaid inventory, so it cannot catch the raw-vs-monthly drift | `TrafficReconciliationTest.php:73-82` |
