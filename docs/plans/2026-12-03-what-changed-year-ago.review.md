# Review: What changed vs the same period last year, round 1

2026-12-03 — 0 Must, 3 Should, 4 Consider.

Checked: the whole diff from 3d2fd19 (PNGs listed only), contracts, tests, stories, L3 fixes; owned paths OK
(165 files); verify output all green; golden: only `company-changes.json` +1 line (`"compare": "previous"`) and
the new `company-changes-year.json`; baselines untouched.

| AC | Status | Evidence |
|---|---|---|
| AC-1 | done | `ui/tests/whatChanged.test.js` "year-ago AC-1…"; `useCompanyChanges.test.js`; stories `YearAgo`, `YearAgoSwitch` |
| AC-2 | done | `CompanyChangesYearAgoTest::test_year_ago_ac2_…`, `…figures_equal_the_by_company_rows_of_both_windows`; golden `company-changes-year` |
| AC-3 | done | `YearAgoPeriodTest::test_a_period_ending_today_is_cut_to_the_same_days`; `CompanyChangesYearAgoTest::test_year_ago_ac3_…` |
| AC-4 | done | `YearAgoPeriodTest::test_february_ends_on_the_last_day_of_february`, `…leap_day_moves_to_the_28th` |
| AC-5 | partial | heading, lead, card bar checked; the year empty state is not (finding 2) |
| AC-6 | done | `CompanyChangesYearAgoTest::test_year_ago_ac6_…`; `whatChanged.test.js`; story `YearAgoNoData` |
| AC-7 | done | `YearAgoPeriodTest::test_cut_to_*`; `CompanyChangesYearAgoTest::test_year_ago_ac7_…`; `OpenApiResponseTest`; story `YearAgoPartlyCovered` |
| AC-8 | done | `ReportRequestValidationTest`; `urlState.test.js`; `whatChanged.test.js` |
| AC-9 | done | `whatChanged.test.js`; story `OpenInReportYearAgo`; `urlState.test.js:70` |
| AC-10 | partial | behaviour right (`ExchangeTotals.vue:275`) but untested (finding 1) |
| AC-11 | done | `AppHeader.test.js`; `whatChanged.test.js`; story `HeaderNav` |
| AC-12 | done | `CompanyChangesAccessTest::test_a_buyer_and_a_seller_get_403_for_the_year_ago_comparison` |

| # | Severity | Finding | Where |
|---|---|---|---|
| 1 | Should | AC-10 untested: the Totals link "What changed since …" (`goChanges`) is never exercised; a `compare: 'year'` there would pass every test | `ui/src/reports/exchange/ExchangeTotals.vue:275`, `ui/tests/urlState.test.js:70` |
| 2 | Should | AC-5 year empty state ("No company moved … vs Sep – Nov 2025") is not checked by any test or story | `ui/tests/whatChanged.test.js:57`, `exchangeCopy.js:70` |
| 3 | Should | mocks README says the year fixtures are hand-written; `generate.mjs` writes them since T13 | `ui/src/mocks/README.md:81` |
| 4 | Consider | manager with no year-ago deals while the exchange has partial data: "No data…" and "Data from 1 Oct 2025…" notices both show; hide the partial notice when `!hasPrevious` | `WhatChanged.vue:28,32`, `RunCompanyChanges.php:53-56` |
| 5 | Consider | with `coveredFrom` the whole-baseline labels come from client date logic; option: a `baselinePeriod` field in the response | `ui/src/stores/changes.js:125-130,160` |
| 6 | Consider | no story shows the AC-6 year-ago New/loss cards (`YearAgoNoData` uses the empty `no-data` scenario) | `WhatChanged.stories.js:127-131` |
| 7 | Consider | `api-contract.md` endpoint table still says "What changed vs the previous period" | `docs/architecture/api-contract.md:41` |

Architecture and security: clean (pure Domain `YearAgoPeriod`; only the `StatisticsStore` port; no new SQL or
metric expression; `compare` on an allow-list; 403 before validation; nothing exchange-only reaches buyer/seller).

Verdict: FIX NEEDED

# Review: What changed vs the same period last year, round 2

2026-12-03.

Fix diff `b63a7da..b501836 -- ui/`; `tests/whatChanged.test.js` 13 passed; owned paths OK (168 files).

| # | Round-1 severity | Status | Evidence |
|---|---|---|---|
| 1 | Should | fixed | `whatChanged.test.js` "year-ago AC-10: the Totals link …": clicks `what-changed-link`, asserts no `compare` in the href; fails if `goChanges` passes `compare: 'year'` |
| 2 | Should | fixed | `whatChanged.test.js` "year-ago AC-5: nothing moved names the year-ago period" (`vs Sep–Nov 2025`); fails if the empty state used the previous-period label |
| 3 | Should | fixed | `ui/src/mocks/README.md:81-82` matches `generate.mjs:397-458` |

Findings 4–7 (Consider) stay open and go into the PR. No new findings. AC-5 and AC-10 now done; all 12 ACs done.

Verdict: PASS
