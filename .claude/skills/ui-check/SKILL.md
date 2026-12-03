---
name: ui-check
description: "The UI check step of docs/process/workflow.md, run by the MAIN session: opens the running app at http://localhost:8080 in a browser through the Playwright MCP, walks the spec's screen scenarios as each persona, and writes a pass/fail report with screenshots for the reviewer and the PR. Replaces end-to-end test suites: nothing is committed as a test. Use after any change a person would see in the app (a screen, a filter, a chart, an export, routing by persona), at integration before the reviewer, or when the user says 'check the UI', 'перевір UI', 'прокликай', /ui-check."
---

# UI check: an agent walks the app like a person

This project has **no end-to-end test suite**. What a person would see in the app is checked by this step:
the main session opens the running, seeded stack in a browser, does what the spec says, and records what it
saw. Unit, contract and Storybook checks stay in `scripts/verify.sh`; this step covers what only the real
app with real data shows.

Run it yourself, in the main session: the `implementer` and the `reviewer` have no browser.

## When

- After integration in `/run-plan`, after `scripts/verify.sh --full` is green and **before** the reviewer.
- In Quick and Small mode, after the change, when it touches anything a person sees.
- After a Must fix that changed a UI file: only the affected scenarios.
- Not for backend-only, schema-only or docs-only changes: write `UI check: not needed (<why>)` in the report.

## Before you start

1. The stack runs and is seeded: `make up` (first start seeds, a few minutes), then the app answers at
   http://localhost:8080. If it does not come up, the check is `inconclusive` with the reason; never `pass`.
2. The browser tools (`mcp__playwright__browser_*`) come from `.mcp.json`. If they are missing, the session
   started before the server was added or the person has not approved it: say so and stop, do not fall back
   to curl. The server drives the host's Google Chrome (headless, 1440×900); if Chrome is missing, the person
   runs `npx playwright install chrome` once.

## Scenarios

Take them from the spec, in this order, until every screen the change touched has at least one:

1. Every AC whose `observable:` says `UI check`, one scenario each.
2. Any other AC about a screen, a filter, a chart, an export or what a persona sees.
3. For each touched route: open it as each persona that can reach it; the screen renders with data, the
   console has no errors, nothing overflows at 1440 px.

At most 25 scenarios. Write the list down (id, persona, route, steps, expected) before you open the browser.

## How to walk one scenario

1. **Persona.** Pick it in the demo strip at the top ("View as"): `Exchange`, or a company under
   *Buyer (DSP)* / *Seller (SSP)*. A switch lands on that persona's home screen.
2. **Route and state.** Navigate, then set filters, periods and toggles with the controls, the way a person
   would. Report parameters live in the URL: copy the URL into the report so the scenario can be replayed.
3. **Check what the spec says, with values.** Read the numbers and labels from the page snapshot, not from a
   screenshot. "The table shows something" is not a check; "Total row Net profit = $… and equals the sum of
   the rows" is.
4. **Access.** As a buyer or seller, nothing exchange-only is on the screen or in an export (profit, margin,
   share, the other side's prices). Any of it visible is a `fail`, whatever the spec says.
5. **Console and network.** No console error; no failed `/api/v1` request (a 422 for a persona is a `fail`
   unless the scenario expects it).
6. **Screenshot** of the final state: `browser_take_screenshot`, saved under
   `docs/plans/<plan>.ui-check/` (or the scratchpad for a Quick change). Screenshots are evidence for the PR,
   not baselines: never compare against them later.

## Report

Write `docs/plans/<plan>.ui-check.md` (Quick: in your answer):

```markdown
# UI check: <plan> on <short sha>

Stack: make up, seed of <date>. Browser: Playwright MCP, Chrome, 1440×900.

| # | AC | Persona | Route | Result | What I saw |
|---|----|---------|-------|--------|------------|
| 1 | AC-4 | Exchange | /exchange?… | pass | Totals: 14 rows, Total Net profit $… = Σ rows |
| 2 | AC-20 | Buyer · Apex Demand | /cabinet/buyer | fail | "Margin" column visible |

Verdict: pass | fail | inconclusive (<reason>)
```

- `pass` only for what you saw pass. Never pass a scenario because the code looks right.
- A `fail` becomes a backlog task for the owning lane, with the scenario row; rerun only that scenario after
  the fix.
- The reviewer gets this file as evidence: for a screen AC, a `pass` row is the evidence instead of a test.

## Do not

- Write Playwright, Cypress or any other end-to-end test files, or add an `e2e` mode, target or step. The
  check is the agent walking the app, not a suite in the repo.
- Change the seed, the data or the code to make a scenario pass during the check: report it.
- Commit the screenshots folder unless the plan asks for it; link it from the PR instead.
