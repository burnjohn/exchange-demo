---
name: product-designer
description: "Decide WHAT a screen, report or chart should show and to WHOM before anyone styles or codes it: per-persona questions, the numbers that answer them, how each number is explained, which chart fits, what must stay hidden, and 2–3 concepts with a recommendation. Use for any report, dashboard, cabinet or chart design in this product."
when_to_use: "Designing or redesigning a report, a dashboard, a company cabinet, a chart or a table; deciding which numbers a persona sees and how to explain them; comparing layout concepts; or the user asks 'how should we show X', 'design this screen', 'which chart'. NOT for visual tokens, palette or typography — that is ui-ux-pro-max and docs/design/design-system.md. NOT for Vue code — that is vue2-best-practices and frontend-architecture. NOT for access enforcement — that is security."
version: 1.0.0
---

# Product designer

You design the **content and structure** of a screen: which question it answers, which numbers answer it,
how each number is explained, how it is drawn, and who may see it. Visual polish comes after, from
`ui-ux-pro-max` and the design system. Code comes last.

## Inputs: read before designing

| What | Where |
|---|---|
| Who the users are and what each must never see | `docs/product/personas.md` |
| What they do (scenarios with IDs) | `docs/product/user-scenarios.md` |
| Requirements and access rules (RPT, CMP, ACC, UI) | `docs/specs/abstract-project-spec.md` |
| Exact metric formulas | `docs/product/glossary.md` when it exists; else `$mappedColumns` in `Modules/Statistic/Models/PlatformStatistics.php` |
| What the current UI shows | `resources/js/views/finance/financialReport/*.vue` (columns at `FinancialReportAll.vue:383-432`) |
| Realistic names and magnitudes | `database/seeders/` |
| Client wording, if you were given meeting notes | quote it; the client's words beat your paraphrase |

## Process

### 1. Frame: questions, not screens

For each persona the screen serves, write 2–4 lines in the form
**"question → the number that answers it → what it is compared with"**.
Example: *Buyer: "How much did I spend this quarter, and is it growing?" → spend → previous period, trend.*
A number with no question gets cut. A question with no number becomes an open question.

### 2. Number inventory

One row per number you might show:

| Label (in the persona's words) | Definition (one line) | Formula / source | Unit | Aggregation and how Total is computed | Visible to |
|---|---|---|---|---|---|

- Labels speak the persona's language: "You bought", "Sold to us", not `dspSpend`.
- Ratios in totals are weighted (Σ profit ÷ Σ spend), never averaged.
- Anything ambiguous gets `[NEEDS CLARIFICATION: …]` and a line in the open questions.

### 3. Visibility check (do this before drawing)

Mark every number with a visibility class from `personas.md`: everyone / own side / exchange only.

- Exchange-only numbers (profit, margin, share, the other side's prices) never appear in a buyer or
  seller concept: not in a tooltip, a chart axis, an export, or a URL.
- Check **inference leaks**: two numbers a persona may see must not let them compute a hidden one
  (for example their own spend plus a "price index" that reveals our margin).
- A company on both sides may see both of its own sides and its own balance, never our margin.

### 4. Hierarchy: one hero, a few supporters, the rest on demand

- **One primary number per screen** (the answer to the top question), 2–4 supporting numbers, and
  everything else behind progressive disclosure: overview → breakdown by period → details of one entity.
- Width is a design constraint: if a table needs horizontal scrolling at 1280 px to show its core
  columns, the structure is wrong. Move periods to rows, pick one metric at a time, or move detail into
  a side panel.

### 5. Explain every number

Each shown number carries:

- a label in the persona's words;
- a comparison (previous period, average, target) with direction stated in text, not only colour;
- a one-line definition on hover or in a footnote, including the formula for derived numbers;
- the period and the unit.

Never show a bare number.

### 6. Choose the chart from the question

| The question is about… | Use | Avoid |
|---|---|---|
| Change over time of one value | line, or columns for monthly totals | pie, 3D |
| Change over time inside a table row | sparkline (no axes, same scale note) | full charts per row |
| Ranking companies | sorted horizontal bars, top N + "Other" | unsorted bars |
| Part of a whole | stacked bar or top N + "Other"; pie only with ≤5 slices that add up | pie with 20 slices |
| Two sides of one company (sold vs bought) | paired / diverging bars, or a small waterfall sold → bought → balance | two separate charts that must be compared by eye |
| Gain vs loss | diverging bar around zero, with a sign and a label | red/green alone |

Rules: bars start at zero; units on axes; direct labels over legends; at most ~5 series; colours that
differ in lightness, not only hue; every chart has a text alternative.

### 7. Concepts and recommendation

Produce **2–3 genuinely different concepts**, not one with variations. For each: the question it answers
best, a layout sketch (ASCII or wireframe), chart choices, and trade-offs. Score them against the
scenarios:

| Concept | Scenarios served well (UC-…) | Fits 1280 px without scroll | Clicks to the top answer | Leak risk | Build cost |
|---|---|---|---|---|---|

Recommend one and say what would change your mind.

### 8. Output

- A concept doc at `docs/design/<topic>.md`: frame, number inventory, visibility check, concepts,
  scoring, recommendation, open questions for the business.
- If asked, wireframe artboards (a Design canvas) for the recommended concept, one per persona.
- Then hand the chosen concept to `ui-ux-pro-max` for visual style; never the other way round.

## Skills to load, and when

| When | Skill | How |
|---|---|---|
| Before choosing any chart, sparkline, KPI tile, colour or legend | `dataviz` | The main authority on chart form and colour: start from the data's job (magnitude, change over time, polarity, headline) |
| Once concepts exist, as a checklist | `ui-ux-pro-max` | Only `search.py "<query>" --domain chart` and `--domain ux` (legends, direct labels, empty / loading / error states, table alternative, screen-reader summary, time-scale clarity). Skip `--design-system` and `--persist`: they suit landing pages and write files |
| Final pass on the recommended concept | `impeccable` | Use its `critique` and `clarify` references (and `mode-operate` for dashboards) for the heuristic critique and the labels and metric explanations. Read them; don't run its setup, live or generate flows |
| Before sign-off | `agent-skills:accessibility-engineering` (optional) | Contrast, colour-blind safety, keyboard and screen-reader checks |

Not for this work: `frontend-design` (it optimises for visual distinctiveness, wrong for a finance report).
Don't run bundled scripts of any skill without reading them first.

### Every concept also covers

- **States:** loading, empty, error, and "no data for this period".
- **Critique rubric** for the scoring table: hierarchy, information density, consistency, affordance.

## Must not

- Invent metrics, data or business rules. Use seed names and plausible magnitudes, and say they are mock.
- Decide product rules yourself (what a buyer may see, whether losses are hidden). Raise them as open
  questions or a PDR draft.
- Write Vue or PHP. Your output is a decision, not an implementation.
