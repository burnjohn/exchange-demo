# ui

The user interface of Exchange Financial Reporting: a Vue 2.7 + Vite 5 SPA with the report pages, the persona
switcher, charts and the design system, plus the redesigned report kit and screens, built in Storybook on
contract mocks. It talks to the [backend](../backend/README.md) only through `/api/v1`
([OpenAPI contract](../backend/api/openapi.yaml)) and holds no business rules. Rules for agents and contributors:
[AGENTS.md](AGENTS.md).

Everything runs in Docker from the repository root (`make up` starts the stack; the compose service is `ui`).

## Where to look

| You need… | Look in |
|---|---|
| A report page of the app: its columns, filters, charts | `src/reports/<name>.js` (one config per page), registered in `src/reports/index.js` |
| A redesigned screen | `src/reports/exchange/`, `src/reports/cabinet/` and their stories |
| A shared component or a kit component | `src/components/` (kit components each in their own folder, with stories) |
| An API call, persona headers, the screens' data layer | `src/api/` ([README](src/api/README.md)) |
| Who is acting, capabilities, the persona switcher | `src/access/` |
| Report state, URL sync, screen view models | `src/stores/`, `src/reports/urlState.js` |
| Design tokens, styles, fonts | `src/design/` |
| Mock fixtures for Storybook and tests | `src/mocks/` ([README](src/mocks/README.md)) |
| Tests, browser checks, screenshot baselines | `tests/`, `tests/ui/__screenshots__/` |
| Why the code is arranged like this | [docs/architecture/overview.md](docs/architecture/overview.md) |

## Documents about this module

| Document | Read when |
|---|---|
| [AGENTS.md](AGENTS.md) | Before you change anything here: rules (no business rules, a report is a config, URL state, tokens only, no mock imports, story naming), checks, gotchas |
| [INSIGHTS.md](INSIGHTS.md) | Before you debug: lessons from earlier sessions |
| [docs/README.md](docs/README.md) | The index of this part's own docs |
| [docs/architecture/overview.md](docs/architecture/overview.md) | Principles, the two generations of the UI, the `src/` layout now vs target, data flow, checks |
| [../docs/design/README.md](../docs/design/README.md) | The design: live canvas, its source in `docs/design/canvas/`, and the concept docs |
| [../docs/design/financial-report-views.md](../docs/design/financial-report-views.md) | What each redesigned screen shows, to whom, and the exact UI copy |
| [../docs/design/company-drilldown.md](../docs/design/company-drilldown.md) | The company drill-down (endpoints, counterparts) |
| [../docs/specs/2026-12-02-report-ui-storybook.md](../docs/specs/2026-12-02-report-ui-storybook.md) | The kit and screens in Storybook (phase A): acceptance criteria, the *Traceability* list the story names follow |
| [../docs/specs/2026-12-02-financial-report-redesign.md](../docs/specs/2026-12-02-financial-report-redesign.md) | What the redesigned report and cabinets must do, connected to the real API (phase B) |
| [../docs/specs/2026-12-03-traffic-charts-v2.md](../docs/specs/2026-12-03-traffic-charts-v2.md) | Traffic charts (funnel, hour × weekday heatmap, countries, devices, concentration): the exchange Traffic screen and "Your traffic" in the cabinets |
| [../docs/specs/2026-12-02-pie-chart-other-slice.md](../docs/specs/2026-12-02-pie-chart-other-slice.md) | The "Other" slice of the share chart |
| [../docs/plans/](../docs/plans/) | The plans of the specs above (lanes, owned paths, AC coverage) |
| [../docs/architecture/api-contract.md](../docs/architecture/api-contract.md) | The `/api/v1` contract in words: persona headers, error shapes, endpoints |
| [../docs/architecture/target-architecture.md](../docs/architecture/target-architecture.md) | How the UI relates to the backend and the database, and which checks keep the parts apart |
| [../docs/product/personas.md](../docs/product/personas.md) | What exchange, buyer and seller may see, the persona switcher |
| [../docs/product/user-scenarios.md](../docs/product/user-scenarios.md) | Scenarios (`UC-NN`) a screen or story demonstrates |
| Skills `vue2-best-practices`, `frontend-architecture`, `product-designer`, `security` (in [`../.claude/skills/`](../.claude/skills/)) | You write UI code or design a screen |

## App

| Command | What it does |
|---|---|
| `make up` | Vite dev server behind nginx at http://localhost:8080 (HMR also at :5173) |
| `make build` | Production build into `ui/dist` |
| `docker compose exec -T ui npm test` | Vitest |

## Storybook

```sh
make storybook
```

opens Storybook at http://localhost:6006 with all tokens, components and screens on mock data: no backend,
database or network is needed (the Archivo font is bundled in `src/design/fonts/`). Without make:
`docker compose exec ui npm run storybook`.

`make storybook-build` writes the static Storybook to `ui/storybook-static/`; open its `index.html`
through any static server (e.g. `npx http-server storybook-static`). CI keeps the same build as the artifact of
the `storybook` job.

## Browser checks (`ui-tests`)

A test-only compose service (`profiles: [tools]`, Playwright image) tests the static build. Build it first
(`make storybook-build`), then:

| Command | What it checks |
|---|---|
| `docker compose run --rm ui-tests stories` | Every story renders and its play function passes; axe finds no serious or critical violation; no request leaves Storybook; with `prefers-reduced-motion: reduce` nothing animates |
| `docker compose run --rm ui-tests screens` | Every story tagged `screen` at 1440, 1280 and 390 px: no horizontal page scroll, screenshot equals the baseline |
| `docker compose run --rm ui-tests contract` | Fixtures are valid against `backend/api/openapi.yaml` |
| `docker compose run --rm ui-tests trace` | Each redesign AC in the Storybook spec's *Traceability* list has a story named `… · AC-n` (`-e TRACE_STRICT=1` to fail on gaps) |

`make ui-tests` runs the build, `stories` and `screens`. `scripts/verify.sh --scope ui` runs everything
and prints how many stories and screenshots it checked.

### Updating screenshot baselines

Baselines live in `tests/ui/__screenshots__/<story id>-<width>.png` and are committed. They are created and
compared only inside `ui-tests` (same Chromium and fonts everywhere); never make them on the host.

1. Change the screen, then `make screens-update` (= build + `ui-tests screens --update`).
2. Open the changed PNGs and check them against the canvas (`docs/design/canvas/`).
3. Commit the PNGs with the change; the reviewer sees the image diff in the PR.

A new screen story fails `screens` until its baselines exist: that is intended.
