# frontend

Vue 2.7 + Vite 5. The legacy app lives in `legacy/`; the report UI is being built in `src/` with Storybook on
contract mocks. Rules for agents and contributors: [AGENTS.md](AGENTS.md).

Everything runs in Docker from the repository root (`make up` starts the stack).

## App

| Command | What it does |
|---|---|
| `make up` | Vite dev server behind nginx at http://localhost:8080 (HMR also at :5173) |
| `make build` | Production build into `frontend/dist` |
| `docker compose exec -T frontend npm test` | Vitest |

## Storybook

```sh
make storybook
```

opens Storybook at http://localhost:6006 with all tokens, components and screens on mock data: no backend,
database or network is needed (the Archivo font is bundled in `src/design/fonts/`). Without make:
`docker compose exec frontend npm run storybook`.

`make storybook-build` writes the static Storybook to `frontend/storybook-static/`; open its `index.html`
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

`make ui-tests` runs the build, `stories` and `screens`. `scripts/verify.sh --scope frontend` runs everything
and prints how many stories and screenshots it checked.

### Updating screenshot baselines

Baselines live in `tests/ui/__screenshots__/<story id>-<width>.png` and are committed. They are created and
compared only inside `ui-tests` (same Chromium and fonts everywhere); never make them on the host.

1. Change the screen, then `make screens-update` (= build + `ui-tests screens --update`).
2. Open the changed PNGs and check them against the canvas (`docs/design/canvas/`).
3. Commit the PNGs with the change; the reviewer sees the image diff in the PR.

A new screen story fails `screens` until its baselines exist: that is intended.
