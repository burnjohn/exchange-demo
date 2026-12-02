# Design

| What | Where | Use it for |
|---|---|---|
| **Live canvas** (view, click through, comment) | <https://claude.ai/artifact/6K9yMk3SyC7QzXjeBpEzPy> | Looking at the design. Private: the owner shares it from the page's Share menu |
| **Canvas source** (the same five screens) | [canvas/](canvas/) | The version of record: reviewed in PRs, read by agents and developers when building. Numbers in it are mock |
| What each screen shows, to whom, and why | [financial-report-views.md](financial-report-views.md) | Questions, numbers, visibility rules, concepts, exact UI copy, open questions Q1–Q16 |
| Company drill-down (endpoints, counterparts) | [company-drilldown.md](company-drilldown.md) | UC-15 decision |
| The build spec | [../specs/2026-12-02-financial-report-redesign.md](../specs/2026-12-02-financial-report-redesign.md) | Acceptance criteria, report shapes, assumptions A1–A8 |

Screens in [canvas/](canvas/): `Main` (exchange, by company, Totals), `Period` (exchange, By period), `Buyer`,
`Seller` (a new seller), `Both` (a company on both sides). `canvas.json` holds their layout and the notes.

When the design changes, update the live canvas and copy its files into `canvas/` in the same PR, so the two
never drift. If they disagree, `canvas/` in `main` wins.
