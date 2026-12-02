---
id: SPEC-2026-12-02-pie-chart-other-slice
status: approved
date: 2026-12-02
requirements: [RPT-05]
supersedes: none
---

# Spec: "Other" slice in the share pie charts

## Problem and why

The Financial Report tab and the Profit By tab each show a pie chart of the top 20 rows by profit, plus an
"other" slice for the rest. The "other" slice is always 0: the rows outside the top 20 are never counted.
The slices therefore do not add up to the report total, which breaks RPT-05 ("the share chart has an
'Other' slice, so slices add up to the total") and understates how concentrated the business is.

## Goals and non-goals

- Goal: the slices of each share pie chart add up to the total of the measure it shows.
- Goal: the "Other" slice appears only when there is something left over.
- Non-goal: changing which measure a chart shows (Net Profit on Financial Report, Profit on Profit By), the
  top-20 limit, the line chart, the table, or anything the API returns.
- Non-goal: how charts handle negative values (see *Edge cases*).

## User stories

- As the exchange, I want the share chart's slices to add up to the report total, so that I can read each
  company's real share.

## Acceptance criteria (EARS)

- **AC-1.** WHEN a share pie chart has more than 20 distinct rows, the chart SHALL show the 20 largest rows
  by its measure and one slice labelled "Other" whose value is the sum of that measure over all remaining
  rows. _(observable: unit test with 25 rows)_
- **AC-2.** WHEN a share pie chart has 20 distinct rows or fewer, the chart SHALL show one slice per row and
  no "Other" slice. _(observable: unit test with 20 rows and with 3 rows)_
- **AC-3.** The sum of all slice values of a share pie chart SHALL equal the sum of its measure over all
  rows of the table, excluding the Total row. _(observable: unit test; manual check against the Total row
  on the demo seed)_
- **AC-4.** WHEN the same name appears in several table rows (for example with extra dimension columns
  shown), the chart SHALL count it as one slice whose value is the sum of those rows. _(observable: unit
  test with a repeated name)_
- **AC-5.** The Financial Report tab and the Profit By tab SHALL compute their pie chart data with the same
  rules, each with its own measure: Net Profit total on Financial Report, Profit total on Profit By.
  _(observable: both tabs use one shared, tested computation)_
- **AC-6.** The frontend SHALL have an automated test command that runs as part of
  `scripts/verify.sh --scope frontend`. _(observable: `VERIFY OK scope=frontend` shows the test run)_

## Numbers

None. The API, its metrics and every golden snapshot stay unchanged; only the client-side chart data
changes. The label changes from "other" to "Other".

## Edge cases

- Empty report (no rows) → the chart has no slices and no "Other" (AC-2).
- Exactly 20 rows → no "Other" (AC-2).
- Ties at the 20th place → accepted: the order among equal values is whatever the sort gives; the sum is
  unaffected (AC-3).
- Negative values (a row with negative Net Profit, or an "Other" sum below zero) → accepted: no handling in
  this spec. The chart library does not draw negative slices; this is a separate product question.
- A name that is literally "Other" → accepted: no handling.

## Access

No change. The charts are on the exchange view only; buyer and seller views do not exist yet (migration
step R5).

## Contracts

None crosses a boundary. The shared computation takes rows, the name column, the measure and the limit, and
returns chart rows `[name, value]` with the header row first, as the chart component expects today.

## Open questions

None.
