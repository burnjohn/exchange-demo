---
status: draft
date: 2026-12-02
method: .claude/skills/product-designer/SKILL.md
scenarios: UC-03, UC-07, UC-15
extends: docs/design/financial-report-views.md (Concept A)
---

# Company drill-down in the exchange report

> What opens when the exchange clicks a company row. **All numbers in the mockup are mock**; names come from
> `ReferenceDataSeeder`. Exchange persona only.

## 1. Frame

The side panel already answers "how does this company look over time" (12-month mirrored chart, 3-month
table). Expanding the row must answer a different question, or it is duplication.

| Persona | Question | Number that answers it | Compared with |
|---|---|---|---|
| Exchange (AM) | Which of its integrations brings the money, and which one dropped or loses? (UC-15, UC-07) | Sold / bought / net profit per **endpoint** | Same endpoint, previous period; sibling endpoints |
| Exchange (AM, BizDev) | Whom does it trade with? Is it dependent on one partner? (UC-15) | Volume per **counterpart**, top 5 + Other, share of the company's side | Other counterparts of the same company |

Cut: margin per endpoint (denominator not on seller rows, same reason as the main table), counterpart
profit (Q1 overlap makes it double-count).

## 2. Number inventory (additions only)

| Label | Definition | Formula / source | Unit | Aggregation | Visible to |
|---|---|---|---|---|---|
| Endpoint row: Sold to us / Bought from us | Same as the company columns, restricted to one endpoint | `sspSpend` where `sspId` = endpoint / `dspSpend` where `dspId` = endpoint | USD | Σ endpoints of a side = the company's side | Exchange |
| Endpoint row: Net profit, Δ, 12 months | Same definitions as the company row | `netProfit` filtered by endpoint | USD, % | Σ endpoints = company row (no overlap inside one company) | Exchange |
| Counterpart volume | What the company bought from a seller (or sold to a buyer) through us | `dspSpend` grouped by `sspId → company` (or the reverse) | USD | Top 5 + "Other (n)"; Σ = the company's side | Exchange |
| Counterpart share | Counterpart volume ÷ the company's side total | ratio of sums | % | Not totalled | Exchange |

## 3. Visibility check

- Endpoints and counterparts are **exchange only**. Cabinets never get a counterpart breakdown
  (financial-report-views.md §3, rule 1: self-trade would reveal margin).
- Counterpart lists exclude the company itself; self-trade, if it exists (Q8), shows as a footnote, not a row.
- No new inference leak: everything here is already visible to the exchange in aggregate.

## 4. Concepts

| | A. Child rows in the table | B. Tabs in the side panel | C. Full-width expansion card under the row |
|---|---|---|---|
| Shape | Click a row: it expands, endpoints appear as indented child rows **in the same columns** (bars, net, profit, Δ, sparkline). Counterparts go to the panel | Panel gets tabs Overview / Endpoints / Counterparts; the table never changes | Row opens a card spanning the table with two mini tables (endpoints, counterparts) |
| Best for | Comparing an endpoint with its company and with other companies, column by column | Keeping the table scannable | Reading everything about one company in one place |
| UC-15 "same metrics" | 3: literally the same columns | 2: same metrics, other layout | 2 |
| Fits 1280 px | yes (no new columns) | yes | yes, but pushes rows far down |
| Clicks to the answer | 1 | 2 (row, then tab) | 1 |
| Duplication with panel | none | none | high (time data repeats) |
| Build cost | low: reuses row cells | medium | medium |
| Hierarchy / affordance | 3 (chevron + indent read as "inside this row") | 2 (hidden behind tabs) | 2 |

## Recommendation

**A for endpoints + counterparts as a panel section.** One click on a row selects it (panel) and
expands it (endpoints); a second click collapses. Endpoint child rows reuse every company column, so
"which integration dropped" reads in the same Δ column. Counterparts carry a different measure
(share of the company's side), so they get their own ranked-bar list in the panel instead of being
squeezed into table columns.

Would change it: if most companies have one endpoint (seed: 1–3), the expansion is often a single row
that repeats the parent; then B wins. Check the real distribution before building.

## States

- One endpoint: show it anyway, with the note "One endpoint: same as the company row."
- Endpoint with no activity this period: shown with "—" and "No traffic since {month}".
- Counterparts with fewer than 5: no "Other" row.
- Loading: child rows as two skeleton rows of final height.

## Open questions

1. Endpoint names: is there a human-readable name, or only region + protocol + id?
2. Counterpart grain: company (after linking) or account? Company is assumed.
3. Should counterpart volume show our net profit too? Blocked by Q1 (overlap).
