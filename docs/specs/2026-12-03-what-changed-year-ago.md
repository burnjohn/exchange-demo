---
id: SPEC-2026-12-03-what-changed-year-ago
status: approved
date: 2026-12-03
approved: 2026-12-03 (person; recommended answers taken: seed stays 14 months, URL value `year`)
requirements: [INS-01, INS-02, RPT-06]
supersedes: none (extends SPEC-2026-12-03-what-changed; its "previous period only" decision is lifted)
depends-on: SPEC-2026-12-03-what-changed (the screen, the kinds, the thresholds and the `company-changes` report)
---

# Spec: "What changed" against the same period last year

## Problem and why

"What changed" compares each company with the period just before. For a seasonal business that is the wrong
baseline: September – November always beats June – August, so half of the "Grew" list is the season, not the
company. The design has had a "Compare with" choice from the start ("Previous period" | "Same period last
year"); SPEC-2026-12-03-what-changed built only the first. Also, the screen is reachable only from a small link
on Totals, so most people do not know it exists.

Design: canvas artboard [Demo 2 · what changed vs the previous period](https://claude.ai/artifact/6K9yMk3SyC7QzXjeBpEzPy#artboard-Changes), source
[Changes.dc.html](../design/canvas/Changes.dc.html): the "Compare with" select in the filter row. The header nav
item of AC-11 is not drawn; it follows the nav items of [Exchange · Totals](https://claude.ai/artifact/6K9yMk3SyC7QzXjeBpEzPy#artboard-Main).

## Goals and non-goals

- Goal: the exchange can compare every company with the same period one year earlier, with the same kinds,
  thresholds, order and links as today.
- Goal: "What changed" is in the exchange header nav.
- Non-goal: any other baseline (a custom period, an average of several periods, a forecast).
- Non-goal: a change to the kinds, the thresholds (3 % and $1,000) or a metric formula.
- Non-goal: "same period last year" anywhere else (Totals Δ column, cabinets, share chart).

## User stories

- As an account manager, I want to compare my companies with the same months last year, so that the season
  does not hide a real drop or fake a growth.
- As the exchange, I want to find "What changed" in the header, so that I do not need to know the link on Totals.

## Acceptance criteria (EARS)

- **AC-1.** The filter row of "What changed" SHALL have the select "Compare with" with two options: "Previous
  period (<its months>)" and "Same period last year (<its months>)"; "Previous period" is the default.
  _(observable: story; unit test of the labels)_
- **AC-2.** WHEN "Same period last year" is selected, the system SHALL compare each company with the period of
  the same calendar dates one year earlier (Sep – Nov 2026 → Sep – Nov 2025) and list the companies with the
  kinds, thresholds, order and item fields of SPEC-2026-12-03-what-changed AC-2 – AC-8.
  _(observable: backend test on a fixed seed)_
- **AC-3.** IF the period ends today, THEN the year-ago period SHALL be cut to the same days (Dec 1 – 3, 2026 →
  Dec 1 – 3, 2025). _(observable: test with a period ending mid-month)_
- **AC-4.** IF the period includes Feb 29 or its year-ago period would, THEN the year-ago period SHALL end on
  the last day of February of that year. _(observable: unit test, Feb 2028 → Feb 2027)_
- **AC-5.** The heading, the lead, the card rows and the empty states SHALL name the baseline: "What changed vs
  Sep – Nov 2025", "Sep – Nov 2025" on the first bar of each card, "No company moved by 3% and $1K or more vs
  Sep – Nov 2025." _(observable: story `· year ago`)_
- **AC-6.** IF the year-ago period has no data at all, THEN the screen SHALL say "No data for <year-ago period>
  to compare with" and list only New and Turned loss-making, as SPEC-2026-12-03-what-changed AC-11 does.
  _(observable: test; story)_
- **AC-7.** IF the year-ago period has data for only part of its days, THEN the screen SHALL say which days it
  covers ("Data from 1 Oct 2025: Sep 2025 is not compared") and compare the covered days only.
  _(observable: test; story)_
- **AC-8.** The choice SHALL be in the URL (`compare=year`); opening the URL SHALL reproduce the screen; an
  unknown value SHALL fall back to "Previous period". _(observable: URL test)_
- **AC-9.** "Open in the report" on a card SHALL open Totals for the current period with the company selected,
  whatever the baseline. _(observable: story; unit test of the link)_
- **AC-10.** The link "What changed since …" on Totals SHALL keep opening the previous-period comparison.
  _(observable: unit test)_
- **AC-11.** The exchange header nav SHALL list "What changed" after "Financial report", marked current on
  that screen; buyers and sellers SHALL NOT get it. _(observable: header test; cabinet stories)_
- **AC-12.** IF a buyer or seller calls the report with `compare=year`, THEN the system SHALL answer 403, as
  for `previous`. _(observable: access test)_

## Numbers

- No formula, aggregation or default filter changes. Both periods use the by-company definitions, so a
  company's numbers for Sep – Nov 2025 equal its row in the by-company report for Sep – Nov 2025.
- The default stays `previous`: the existing `company-changes` golden snapshot does not change.
- New golden snapshot: the `company-changes` response with `compare=year` on the seed.
- The seed stays at 14 months, from Oct 2025 (decided 2026-12-03). The default Sep – Nov 2026 therefore has
  only Oct – Nov 2025 to compare with: the demo shows the partial state of AC-7. No seeded number and no
  existing golden snapshot changes.

## Edge cases

- A company new since last year → New (it had no deals a year ago), even if it traded in the previous period.
  Accepted: that is what the baseline means.
- A company that stopped a year ago and came back → New for this baseline. Accepted.
- A company linked to another account during the year → compared as one company with today's links for both
  periods (as SPEC-2026-12-03-what-changed). Accepted.
- A period longer than a year (Year to date in December) → the year-ago period overlaps nothing; it is the
  same dates one year back. Accepted.
- Switching the baseline keeps the kind filter and the manager filter (AC-8).

## Access

Exchange only, as the existing screen. Net profit of other companies never reaches a buyer or seller; the
scope comes from the actor, never from a request filter. The nav item is not rendered for buyer, seller or
both-sided personas.

## Contracts

`POST /api/v1/reports/company-changes` (OpenAPI first, in the same slice as the code):

- Request: `compare` gains the value `year` (enum `previous` | `year`, default `previous`).
- Response: `previousPeriod` becomes the baseline period for either value (from, to, cut as in AC-3, AC-4);
  new field `compare` echoes the value used; new optional `coveredFrom` (date) when the baseline is only partly
  covered (AC-7).
- No field is removed or renamed; a client that never sends `compare` sees no change.

## Open questions

None. Decided 2026-12-03 (person): the seed keeps 14 months and the demo shows the partly covered baseline
(AC-7); the URL value is `year` (AC-8).
