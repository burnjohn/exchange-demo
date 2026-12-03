# Documentation index

Agents and people start here. The root [AGENTS.md](../AGENTS.md) holds the commands and the rules; this file says
where everything else lives and when to read it.

This folder holds the documents that cross the parts: product, specs, plans, design, process and the overall
architecture. Each part keeps its own documents next to its code, in a `docs/` folder that mirrors this one (see
[Module docs](#module-docs)).

## Module docs

| Part | Start at | Own docs | Read when |
|---|---|---|---|
| `ui/` | [ui/README.md](../ui/README.md) | [ui/docs/](../ui/docs/README.md): [architecture](../ui/docs/architecture/overview.md) | You work on the Vue SPA, the report kit, the screens or Storybook |
| `backend/` | [backend/README.md](../backend/README.md) | [backend/docs/](../backend/docs/README.md): [architecture](../backend/docs/architecture/overview.md) | You work on the API: layers, metrics, reports, access, export |
| `database/` | [database/README.md](../database/README.md) | [database/docs/](../database/docs/README.md): [architecture](../database/docs/architecture/overview.md), [data model](../database/docs/architecture/data-model.md) | You work on MySQL or ClickHouse schemas, dictionaries, the seed |

Each part's `README.md` has a *Documents about this module* table: its own docs, its `AGENTS.md` and `INSIGHTS.md`,
and every shared document below about that part.

## Documents

| Document | Read when |
|---|---|
| [specs/abstract-project-spec.md](specs/abstract-project-spec.md) | You start any feature, or you need goals, constraints, requirement IDs (RPT, CMP, ACC, EXP, UI) or the first-demo scope |
| [product/personas.md](product/personas.md) | You touch what exchange, buyer or seller can see, or the persona switcher and sign-in |
| [product/user-scenarios.md](product/user-scenarios.md) | You write a spec, a test or a demo script; scenarios are referenced as `UC-NN` |
| [architecture/api-contract.md](architecture/api-contract.md) | You change an endpoint: the `/api/v1` contract in words, persona headers, error shapes; the machine-readable form is [`backend/api/openapi.yaml`](../backend/api/openapi.yaml) |
| [architecture/target-architecture.md](architecture/target-architecture.md) | You decide where code goes: the three parts, the rules between them, the checks; links to each part's own architecture |
| [specs/2026-12-02-migration-to-target-architecture.md](specs/2026-12-02-migration-to-target-architecture.md) | You work on the refactoring: steps R0–R8, their order, acceptance criteria and which numbers may change |
| [specs/2026-12-02-financial-report-redesign.md](specs/2026-12-02-financial-report-redesign.md) | What the redesigned report and cabinets must do: slices S1–S5, acceptance criteria, report definitions on OpenAPI v1, assumptions A1–A8; connected to the real API after R4–R6 (phase B) |
| [specs/2026-12-02-report-ui-storybook.md](specs/2026-12-02-report-ui-storybook.md) | You build the UI kit and the redesigned screens in Storybook on contract mocks (phase A of the redesign, now) |
| [specs/2026-12-03-share-chart.md](specs/2026-12-03-share-chart.md) | Draft: share chart of buyers and sellers on the Totals screen (RPT-05), frontend only |
| [specs/2026-12-03-what-changed.md](specs/2026-12-03-what-changed.md) | Draft: "What changed" vs the previous period (INS-01–03), new named report `company-changes` |
| [specs/2026-12-03-traffic-charts.md](specs/2026-12-03-traffic-charts.md) | Approved, demo feature: traffic funnel, hour × weekday heatmap, countries and devices for every persona (own side), margin and concentration for the exchange; new named report `traffic` |
| [specs/2026-12-03-what-changed-year-ago.md](specs/2026-12-03-what-changed-year-ago.md) | Approved, demo feature: "What changed" against the same period last year (`compare=year`) and in the exchange nav |
| [design/README.md](design/README.md) | You need the design: the live canvas link, its source in `design/canvas/`, and the concept docs (what each screen shows and why) |
| [specs/2026-12-03-workflow-comparison.md](specs/2026-12-03-workflow-comparison.md) | Draft: how Workflow 1 and Workflow 2 are compared on the share chart and "What changed": audit findings, fixes before the first run, what is measured |
| [process/workflow.md](process/workflow.md) | You run any task: stages, agents, gates, `verify.sh`, `ship.sh`, `/goal`, `backlog.md`, `DECISIONS.md` |
| [process/workflow-1.md](process/workflow-1.md) | Only for a comparison run: Workflow 1, an agent per stage and per task (`/workflow-1`, `wf1-*` agents), started by a person, never the default |
| [specs/_template.md](specs/_template.md), [plans/_template.md](plans/_template.md) | You write a spec or a plan |

## Planned (not written yet)

| Document | Purpose |
|---|---|
| `product/glossary.md` | Metrics with exact formulas, generated from the code |
| `product/roadmap.md` | Business goals and order of features (from the client) |
| `decisions/architecture/` | ADRs (MADR 4.0, with `scope` and Confirmation `RULE → CHECK`) |
| `decisions/product/` | PDRs and the product decision log |
| `specs/system/` | Current behavior with stable IDs (as-is spec) |
| `specs/` | Feature specs as deltas to the system spec; `specs/_archive/` after merge |
| `design/design-system.md` | Tokens, components and states for the UI |
| `tech-debt.md` | Known debt with priorities; "do not touch" and "explicitly not recommended" |
| `runbooks/` | Add a metric, add a report, reload dictionaries, run a worktree stack |
| `retros/` | `ledger/` (retro entries) and `runs/` (`run.json` per pipeline run), written by `workflow-retro` |

## Where new knowledge goes

| Kind of knowledge | Where |
|---|---|
| A command, or a rule an agent can't infer from code | Root `AGENTS.md` (keep it under ~100 lines) |
| A rule for one part of the code | That folder's `AGENTS.md` |
| How one part is built (its layout, data model) | That part's `docs/` (e.g. `backend/docs/architecture/`), listed in its `README.md` |
| A raw lesson from a session (`file:line`, dated) | That folder's `INSIGHTS.md`, via the `engineering-insights` skill |
| Why we chose a technical option | An ADR in `decisions/architecture/` |
| Why the product behaves this way | A PDR in `decisions/product/` |
| What a feature must do | A spec in `specs/` |
| How to do a recurring task step by step | `runbooks/` or a skill in `.claude/skills/` |

Do not put code walkthroughs, the history of how something was built, or session transcripts here.
