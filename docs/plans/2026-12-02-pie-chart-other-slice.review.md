# Review: "Other" slice in the share pie charts, round 1

| AC | Status | Evidence |
|---|---|---|
| AC-1 | done | `resources/js/lib/finance/shareChart.test.js` › "AC-1/AC-3: 25 rows give top 20 and Other = sum of the rest". It checks the top slice `C25`, the 20th slice `C6` and `Other = 150`. The old code always returned 0 for Other, so this test would fail against it. |
| AC-2 | done | `shareChart.test.js` › "exactly 20 rows have no Other", "3 rows have no Other" and "empty input gives only the header". Logic: `shareChart.js:28` adds Other only when `rest.length > 0`. |
| AC-3 | done | `shareChart.test.js` › the 25-row test checks `sumValues(data)` against the row sum. The other cases check exact `toEqual` output, so their sums are checked too. Both views pass `tableItems`, which already drops the Total row: `FinancialReportAll.vue:474` and `FinancialReportAllProfitBy.vue:384` filter out `!== 'Total'`. |
| AC-4 | done | `shareChart.test.js` › "a repeated name is one slice with the summed value" gives `A = 12`, and "repeated names count as one toward the limit" checks that 20 distinct names plus a duplicate produce no Other. |
| AC-5 | done | `FinancialReportAll.vue:669` calls `buildShareChartRows(..., 'netProfitTotal', 'Net Profit')`. `FinancialReportAllProfitBy.vue:479` calls `buildShareChartRows(..., 'profitTotal', 'Profit')`. Both use the one tested helper. |
| AC-6 | done | `scripts/verify.sh:75-86` adds `frontend_tests` before the build. It fails on a non-zero exit, on no passed tests and on any failed test. The verify output shows `▶ frontend tests … Tests 8 passed (8)`, then `VERIFY OK scope=all full=1`. |

**Hard rules:**
- **Numbers are the contract:** no golden snapshot changed (`git diff --stat 10fbccf...HEAD -- tests/Golden` is empty), and the API is untouched.
- **Margin stays inside:** respected. The change is on the exchange view only and only changes chart data in the browser.
- **No client strings in SQL:** respected. There is no SQL in the change.
- **One formula per metric:** respected. No metric formula changed; only how the chart groups rows.
- **Ids, not names:** respected. The chart groups by the display column, the same as before; no new relation to companies.
- **Baselines only shrink:** `phpstan-baseline.neon` is unchanged.
- **Scope:** `scripts/check-owned-paths.sh` passes ("owned paths OK (12 files)").
- **Target architecture:** respected. The helper is placed where the plan says (`resources/js/lib/finance/`), and the views only call it, so they did not grow.

**Decisions in `DECISIONS.md`:**
- **Ties broken by name:** this narrows the spec's "whatever the sort gives". The slice sums do not change, and the chart is now the same for any input order. Fine.
- **A missing or non-numeric measure counts as 0:** the API returns numbers for `netProfitTotal` and `profitTotal`, so this changes no number shown today. Fine.
- **Vitest 2.1.9 pinned:** it supports Vite 5, and the build step passed.

| # | Severity | Finding | Where | Failing input → wrong result |
|---|---|---|---|---|
| — | — | No findings. | — | — |

Insight candidates:
- **Why Other was always 0:** the old `pieChartData` built `names` from every row before cutting to the top 20. The Other filter `!names.includes(...)` therefore matched no row, so Other was always 0.
- **`lineChartData` still sorts `tableItems` in place** (`FinancialReportAll.vue:643-644` and `FinancialReportAllProfitBy.vue:453`). Any other computed that reads `tableItems` sees an order that changes between computeds. The new helper is safe because it does not depend on input order, but other code that reads `tableItems` is still exposed.

Verdict: PASS
