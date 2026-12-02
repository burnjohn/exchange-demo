---
id: SPEC-2026-12-02-report-ui-storybook
status: approved
date: 2026-12-02
requirements: [UI-01, UI-02, UI-03, UI-04, NFR-04, NFR-06]
supersedes: none
depends-on: R1 (three parts) of SPEC-2026-12-02-migration-to-target-architecture — done
implements-ui-of: SPEC-2026-12-02-financial-report-redesign
---

# Spec: Report UI kit and screens in Storybook, on contract mocks

## Problem and why

The redesign ([2026-12-02-financial-report-redesign.md](2026-12-02-financial-report-redesign.md)) needs the
new backend (R4 named reports, R5 access, R7 companies) before its screens can show real data. Waiting for
that would leave the frontend idle for most of the refactoring. Building the UI kit and the five screens in
Storybook now, on mock responses that follow the real API contract (OpenAPI v1), lets the UI be designed,
reviewed and tested in parallel. When the reports exist, the screens connect to the API with no change to
components or screens: only the data source is swapped.

The look and content are fixed by the design canvas ([../design/canvas/](../design/canvas/), live link in
[../design/README.md](../design/README.md)) and the concept docs
([financial-report-views.md](../design/financial-report-views.md),
[company-drilldown.md](../design/company-drilldown.md)), including the exact UI copy.

## Goals and non-goals

- Goal: Storybook in the frontend part, runnable without the backend, built by the one check.
- Goal: the design tokens, every shared component and the five screens of the canvas as stories, each with its
  states and edge cases.
- Goal: mock data in the exact shape of OpenAPI v1 report responses, passed through the same data layer the
  real API will use.
- Goal: every UI acceptance criterion of the redesign spec demonstrated by at least one story.
- Non-goal: calling the real API, URL state, exports, server-side access, golden snapshots. Those are verified
  when the screens are connected (redesign spec, after R4–R6).
- Non-goal: replacing the legacy pages now; legacy views stay untouched until R6.
- Non-goal: Vue 3. Storybook must work with the project's Vue 2.7 (this caps Storybook at a version that still
  supports Vue 2).

## User stories

- As a frontend developer, I want every component and screen in Storybook with mock data, so that I build and
  test the UI without the backend. (AC-1, AC-2, AC-8–AC-10)
- As the product owner and the client, I want to click through the redesigned screens in a browser, so that I
  review them before they are wired to real data. (AC-3, AC-11–AC-14)
- As the developer who connects the API later, I want the screens to take data only through the data layer
  in the contract's shape, so that connecting them changes no component. (AC-8, AC-9, AC-15)
- As a reviewer, I want each redesign AC traceable to a story and checked automatically for accessibility and
  layout, so that "done" is visible. (AC-4–AC-7, AC-16)

## Acceptance criteria (EARS)

### Storybook

- **AC-1.** WHEN a developer runs the Storybook command from a clean clone, the system SHALL open Storybook with
  all tokens, components and screens, with no backend, database or network running. _(observable: command in
  the README; smoke test loads every story)_
- **AC-2.** The one check (`verify`) SHALL build Storybook and fail when a story fails to build or render.
  _(observable: `scripts/verify.sh --scope frontend` ends `VERIFY OK`; a broken story makes it fail)_
- **AC-3.** The system SHALL produce a static Storybook build that can be opened without a dev environment.
  _(observable: CI artifact opens in a browser)_
- **AC-4.** Every story SHALL pass an automated accessibility check with no serious or critical violations.
  _(observable: Storybook test run with axe in the one check)_
- **AC-5.** Every screen story SHALL render at 1440, 1280 and 390 px with no page-level horizontal scroll, and
  its screenshots SHALL be compared with approved baselines. _(observable: screenshot test; a baseline change
  is reviewed in the PR)_
- **AC-6.** WHERE the user prefers reduced motion, stories SHALL render without animation. _(observable: story
  test with the media query)_
- **AC-7.** For every UI acceptance criterion of the redesign spec listed under *Traceability*, Storybook SHALL
  contain at least one story whose name carries that AC id. _(observable: a check that lists the ids from the
  redesign spec and finds a story for each)_

### Data in stories

- **AC-8.** Components SHALL receive data only as props from screens, and screens SHALL get data only from the
  data layer; no component or screen SHALL import mock data. _(observable: import-boundary lint rule)_
- **AC-9.** Every mock report response SHALL be valid against `POST /reports/{name}` in OpenAPI v1, for the
  report name and request it answers. _(observable: contract test validating every fixture against the YAML)_
- **AC-10.** The mock data SHALL keep the report invariants: Σ company sold and bought equal the totals, gross
  minus the deduction equals net profit, endpoints add up to their company, counterparts plus "Other" add up to
  the company's side, monthly values add up to the period. _(observable: unit test over the fixtures)_
- **AC-11.** Mock data for a buyer or seller actor SHALL contain none of the fields the contract withholds from
  them (profit, net profit, margin, share, the other side's prices, managers, regions, endpoints, counterparts,
  other companies). _(observable: unit test over buyer and seller fixtures)_
- **AC-12.** Mock data SHALL use the seed's company names and the canvas numbers, and include at least: a
  company on both sides (BrightBid), one-sided buyers and sellers, a loss-making company (Lumen Apps), a new
  company (StreamNest TV), a company with one endpoint, and a period above 13 columns. _(observable: fixture
  test listing these cases)_

### Screens and components

- **AC-13.** Storybook SHALL contain the five screens of the canvas, Exchange Totals, Exchange By period, Buyer
  (My purchases), Seller (My sales, new seller) and Both sides (My numbers), each composed only of kit
  components and matching the canvas. _(observable: screen stories; design review against
  `docs/design/canvas/` signed off in the PR)_
- **AC-14.** Every screen story SHALL also exist in the loading, empty, no-data, error and (for exchange screens
  opened as buyer or seller) forbidden states, with the copy from financial-report-views.md §4.
  _(observable: state stories per screen)_
- **AC-15.** WHEN a story switches persona, the screen SHALL take the persona and company from the actor given
  to the data layer, never from story arguments of the screen itself. _(observable: story with the persona
  switcher; screens have no persona props)_
- **AC-16.** Interactive behaviour that needs no server SHALL work in stories: month readout on hover and focus,
  row select and expand, the metric switch of By period, Totals and By period toggle, Show as table.
  _(observable: interaction tests in Storybook)_

## Traceability

UI acceptance criteria of the redesign spec that Storybook must demonstrate (AC-7): AC-1 to AC-12, AC-14 to
AC-27, AC-29, AC-30, AC-32, AC-34, AC-35, AC-36 (on mock data).

Verified only after connecting to the API (not in this spec): AC-13 (URL state), AC-28 (endpoints add up on
the seed), AC-31 (access), AC-33 (exports), and the server-number side of AC-5, AC-11 and AC-30.

## Numbers

None. No formula, aggregation, default filter or golden snapshot changes. Mock numbers are the canvas numbers
and are marked as mock wherever they are shown outside Storybook.

## Edge cases

- Company on one side, both sides, loss-making, new, lost, one endpoint, fewer than 5 counterparts → AC-12
  fixtures, AC-7 stories.
- More than 13 periods → AC-12 fixture, redesign AC-18 story.
- Current month incomplete → redesign AC-23 story with a fixed "today" in the story.
- Phone width → AC-5.
- A fixture drifts from the contract when the YAML changes → AC-9 fails the check.
- Legacy pages → untouched (non-goal); accepted: no handling.

## Access

Storybook is a development tool: it shows mock data only and is never deployed with the product. Stories for
buyer and seller use fixtures without exchange-only fields (AC-11), so the UI is built for what those personas
will actually receive. Real enforcement stays on the server (ACC-02, ACC-03) and is verified in the redesign
spec.

## Contracts

- **Data layer → screens:** view models per screen (the redesign spec's *Contracts* list the reports and
  fields). Screens never see the raw response.
- **Mocks → data layer:** responses in the OpenAPI v1 report shape (paginator envelope, rows keyed by dimension
  and metric names, periods pivoted as `<period>__<metric>`), selected by report name and request. Connecting
  the API replaces the mock source with HTTP calls; nothing above the data layer changes.
- **Storybook → the one check:** build, accessibility run, screenshot comparison, traceability check.

## Open questions

None blocking. Dimension and metric names used in fixtures follow the redesign spec's *Contracts*; R4 fixes
the final names, and fixtures are renamed with it (AC-9 catches the drift).
