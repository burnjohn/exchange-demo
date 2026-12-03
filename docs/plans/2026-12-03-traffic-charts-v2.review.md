# Review: traffic charts v2, round 1

Round 1/3, base 3053274, head d62177a.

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

Verdict: FIX NEEDED

# Review: traffic charts v2, round 2

Round 2/3, fix diff d62177a..50d6a01.

No Must. Should #1–#3 fixed: `companyOptions` drops non-integer `companyId` (`ui/src/stores/traffic.js:62-65`,
test in `useTraffic.test.js`); the both-sided two-manager test (`TrafficTest.php:196`, 800 vs 600 requests, would
be 1400 with a company-level filter); the top-5 sentence says "5 largest … and N account(s) without a company"
when the share is below 100. The renamed `FewBuyers` story now shows the company-less-in-top-5 case; AC-22's
"fewer than 5 → 100 %" stays covered by unit tests on both sides.

| # | Severity | Finding | Where |
|---|---|---|---|
| 9 | Consider | ≤ 5 buyers with one company-less: share is 100 by contract, so the sentence gives 100 % to the named companies only | `ui/src/reports/traffic.js:478-483`, `RunTraffic.php:350-354` |
| 10 | Consider | A named month with no buyer spend reads "5 largest buyers brought 0.0% … (5 accounts without a company)" | `ui/src/reports/traffic.js:478-483` |

Both need a count of company-less accounts in the top 5 in the contract to be exact; not reached by the demo seed.

Verdict: PASS
