---
status: current
date: 2026-12-03
spec: ../specs/abstract-project-spec.md
---

# Target Architecture

> This document describes the architecture the repository has after the migration (steps R1–R8 of
> [the migration spec](../specs/2026-12-02-migration-to-target-architecture.md)). The legacy code is removed;
> `backend/tests/Architecture/NoLegacyTest.php` and Deptrac keep it that way. This page covers what crosses the three
> parts; the inside of each part is in that part's own `docs/architecture/` ([Inside each part](#inside-each-part)).

## Three separate parts

The system consists of three independent parts. Each has its own folder, its own container and its own
`AGENTS.md`. They talk to each other only through explicit contracts.

```
┌───────────────┐   HTTP / JSON (versioned API)   ┌────────────────┐   SQL / drivers   ┌──────────────────┐
│      ui/      │ ──────────────────────────────► │    backend/    │ ────────────────► │    database/     │
│ Vue SPA       │ ◄────────────────────────────── │ Laravel API    │                   │ MySQL: reference │
│ no business   │   OpenAPI contract              │ onion layers   │                   │ ClickHouse: stats│
│ rules         │                                 │                │                   │ schema, seed     │
└───────────────┘                                 └────────────────┘                   └──────────────────┘
```

| Part | Responsibility | Knows about | Does not know about |
|---|---|---|---|
| **ui/** | Rendering, navigation, filters, persona switcher, charts, design system | The API contract only | Tables, SQL, formulas, permissions logic |
| **backend/** | Business rules, metrics, access, reports, export | Its domain; the database only through repository and store interfaces | How the UI looks |
| **database/** | Schemas, materialized views, dictionaries, seed data, schema tests | Nothing above it | Application code |

**Rules between parts:**

- **The API contract is the only bridge between frontend and backend.** It is described in
  `backend/api/openapi.yaml`. The frontend never builds column expressions or filters by raw field name; it asks
  for a named report with parameters.
- **The database is owned by `database/`.** Schema changes, views, dictionaries and the seed live there, not in
  backend code. The backend depends on the schema through its infrastructure layer only.
- **Each part builds, tests and runs on its own:** `ui/` with its own `package.json`, `backend/` with its own
  `composer.json`, `database/` as containers plus schema files and the seed.

## Inside each part

Each part documents its own architecture next to its code; this page keeps only what crosses the parts. Each
part's document also marks where the code does not match the target yet.

| Part | Architecture | In short |
|---|---|---|
| **ui/** | [ui/docs/architecture/overview.md](../../ui/docs/architecture/overview.md) | Vue SPA; a report page is configuration over shared components; report parameters in the URL; HTTP only through `src/api/`; the persona switcher is a shell component |
| **backend/** | [backend/docs/architecture/overview.md](../../backend/docs/architecture/overview.md) | Onion layers Domain → Application → Infrastructure → Presentation, dependencies inward only; metrics defined once in `MetricRegistry`; every request runs for an `Actor`, and `AccessPolicy` scopes it before any SQL is built |
| **database/** | [database/docs/architecture/overview.md](../../database/docs/architecture/overview.md), [data model](../../database/docs/architecture/data-model.md) | MySQL holds reference data people edit, ClickHouse holds statistics; ClickHouse reads MySQL through dictionaries keyed by id; the seed is part of the product |

Every part's `README.md` lists all documents about that part, including the shared ones below `docs/`:
[ui](../../ui/README.md#documents-about-this-module), [backend](../../backend/README.md#documents-about-this-module),
[database](../../database/README.md#documents-about-this-module).

## Checks that keep the architecture honest

| Rule | Check |
|---|---|
| Backend layers depend inward only | Deptrac (`backend/deptrac.yaml`, `backend/tests/Architecture/`) |
| Each part has its own folder, manifest and container; the `ui` container mounts only `ui/` | `backend/tests/Architecture/LayoutTest.php` |
| The UI talks to the backend only through `src/api/` | `ui/tests/importBoundary.test.js` (the target named a lint rule; it is a Vitest test) |
| API responses match `openapi.yaml` | contract tests (`backend/tests/Contract/`; the UI's mock fixtures: `ui/tests/contract/`) |
| Exchange-only metrics never reach a buyer or seller response | feature tests per persona (`backend/tests/Feature/Access/`) |
| Every metric resolves for every storage table that has its base measures | domain unit test (`MetricRegistryTest`) and `MetricParityTest` |
| Numbers on the seed do not change without an approved spec | golden snapshot tests (`backend/tests/Golden/`) |
| Schema and seed are consistent | `database/tests` |
| Links between documents point at existing files and headings | `scripts/check-doc-links.sh` (in `scripts/verify.sh`) |
