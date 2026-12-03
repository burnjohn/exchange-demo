---
id: SPEC-2026-12-03-what-changed
status: draft
date: 2026-12-03
requirements: [INS-01, INS-02, INS-03]
supersedes: none
depends-on: SPEC-2026-12-02-financial-report-redesign (the by-company report and the Totals screen)
---

# Spec: "What changed" for the exchange

## Problem and why

Account managers find out that a company is in trouble when someone reads the full table by chance: a seller
that turned loss-making, a buyer that stopped buying in August, a drop hidden among 24 rows. UC-16 asks for the
opposite: the screen lists what moved, each company against its own previous period, and every item opens the
report that explains it.

Design: canvas artboard **Demo 2 · what changed vs the previous period**
(<https://claude.ai/artifact/6K9yMk3SyC7QzXjeBpEzPy>, source [../design/canvas/Changes.dc.html](../design/canvas/Changes.dc.html)).

## Goals and non-goals

- Goal: for the selected period, list the companies that turned loss-making, stopped trading, dropped, are
  new, or grew, compared with the previous period of the same length.
- Goal: every item says what changed in one sentence with numbers and links to that company in the report.
- Non-goal: alerts, emails or notifications; anomaly detection on days or hours; forecasts.
- Non-goal: any change to a metric formula. The list reads existing metrics.
- Non-goal: insights in buyer or seller cabinets.

## User stories

- As an account manager, I want to see which of my companies dropped or stopped trading, so that I call them
  this week and not next quarter.
- As the exchange, I want to see new and growing companies, so that I know where the growth comes from.

## Acceptance criteria (EARS)

- **AC-1.** WHEN the exchange opens "What changed" for a period, the system SHALL compare every company's net
  profit with its own value in the previous period of the same length (Sep – Nov 2026 → Jun – Aug 2026) and
  list the companies that match a kind in AC-2 – AC-6. _(observable: backend test on a fixed seed)_
- **AC-2. Turned loss-making.** A company whose net profit is below zero now and was zero or above before.
  _(observable: test)_
- **AC-3. Stopped trading.** A company with deals in the previous period and none in this one; the item says
  the date of its last deal. _(observable: test)_
- **AC-4. Dropped.** A company whose net profit fell by at least 3% **and** at least $1,000, and that is not
  already listed by AC-2 or AC-3. _(observable: test at 2.9% / $1,500 and at 3% / $999, both not listed)_
- **AC-5. New.** A company with deals in this period and none in the previous one; the item says the month
  of its first deal. _(observable: test)_
- **AC-6. Grew.** A company whose net profit rose by at least 3% **and** at least $1,000.
  _(observable: test)_
- **AC-7.** The list SHALL be ordered by kind: turned loss-making, stopped, dropped, new, grew; inside a kind,
  by the absolute change in dollars, largest first; ties by company name. _(observable: test)_
- **AC-8.** Each item SHALL show the kind, the company and its sides (Buyer, Seller), a sentence with the
  numbers that explain it, net profit in both periods on one scale, the change in $ and %, and the link "Open
  in the report" to the by-company Totals screen with that company selected and the same period
  (INS-03). _(observable: story; e2e click lands on the selected row)_
- **AC-9.** The switch "All | Loss-making | Stopped | Dropped | New | Grew" SHALL filter the list and show the
  count for each kind; the filter is in the URL. _(observable: story; URL test)_
- **AC-10.** The account manager filter SHALL limit the list to that manager's companies. _(observable: test)_
- **AC-11.** IF the previous period has no data, THEN the screen SHALL say "No data for <previous period> to
  compare with" and list only New and Turned loss-making. _(observable: test; story)_
- **AC-12.** IF nothing matches, THEN the screen SHALL say "No company moved by 3% and $1K or more vs
  <previous period>." _(observable: story)_
- **AC-13.** IF the period ends today, THEN the previous period SHALL be cut to the same number of days, as
  the redesign does for partial months. _(observable: test with a period ending mid-month)_
- **AC-14.** IF a buyer or seller calls the endpoint, THEN the system SHALL answer 403 and the cabinets SHALL
  have no link to the screen. _(observable: access test, as for the by-company report)_

## Numbers

No formula changes. The list uses net profit, bought and sold from `MetricRegistry`, computed for both periods
with the by-company report's definitions, so a company's numbers here equal its row in the report for the same
period. New golden snapshot: the response of the new report on the seed.

## Edge cases

- A company both new and loss-making → listed once, as Turned loss-making (AC-2 wins: most urgent first).
- A company that dropped below zero from a profit → Turned loss-making, not Dropped (AC-4).
- A company linked to another account during the period (company links) → compared as one company, using
  today's links for both periods. Accepted: the link history is not replayed.
- Net profit in the previous period exactly 0 and now positive → not New (it had deals), listed as Grew only if
  the change is at least $1,000; the % is shown as "—".
- Very large lists (> 50 items) → accepted: no paging in this spec; the 24-company seed lists about 10.

## Access

Exchange only (rule: margin stays inside the exchange). Net profit of other companies never reaches a buyer or
seller response. The scope comes from the actor, never from a request filter.

## Contracts

New named report `company-changes` under `/api/v1/reports/` (OpenAPI first, in the same slice as the code):

- Request: `period` (from, to), `compare` = `previous` (only value for now), `manager` (optional), `kind`
  (optional, one of `loss`, `stopped`, `dropped`, `new`, `grew`).
- Response: `previousPeriod` (from, to, cut to the same days), `counts` per kind, `items`: `companyId`,
  `name`, `sides` (`buyer`, `seller`), `kind`, `netProfit` and `netProfitPrevious`, `bought`, `sold` and
  their previous values, `firstDealOn` or `lastDealOn` when the kind needs it.
- The sentence on each card is built in the frontend from these fields; the API returns no copy.

## Open questions

- [NEEDS CLARIFICATION: thresholds for Dropped and Grew. Assumed 3% and $1,000 together. Owner: exchange
  finance lead]
- [NEEDS CLARIFICATION: compare with the previous period only, or also the same period last year (the design
  shows both in the filter, only "previous" is in this spec). Owner: product]
- [NEEDS CLARIFICATION: where it lives: a strip above the companies table on Totals (design), or a tab of its
  own. Owner: product]
