---
name: write-plan
description: "Stage 2 of docs/process/workflow.md, run in the MAIN session after /clear: turns an approved spec into a plan of lanes (backend, frontend, database) with tasks, owned paths, contracts written first in lane 0, and a test per AC, and fills backlog.md. Decides the mode (Quick, Small, Big) and whether lanes may run in parallel. Use when an approved spec needs a plan, or the user says 'plan it', 'зроби план', /write-plan."
---

# Write a plan (main session)

The plan is the hand-off to executors: they get a block of it, never this conversation. Write it in the
main session after `/clear`, reading the spec from its file.

Output: `docs/plans/YYYY-MM-DD-<slug>.md` from [the template](../../../docs/plans/_template.md) (same date
and slug as the spec) and the lane tasks in `backlog.md`. The plan is a working file of the run: it is
deleted after merge, and unfinished tasks move to the backlog.

## Gate first

`grep -n "NEEDS CLARIFICATION" <spec>`: any match, or a spec without `status: approved`, means stop and
tell the person. The spec is input; do not edit it. A requirement you think is wrong becomes a
recommendation in your reply.

## Choose the mode

| Mode | When | How it runs |
|---|---|---|
| **Quick** | 1–3 files, no contract or schema change | The main session does it itself, no subagents, then `verify.sh` |
| **Small** | up to ~10 tasks, one layer or a short chain | The main session works through `backlog.md` under `/goal`; one `reviewer` at the end |
| **Big** | ~10+ tasks, or backend + frontend + database | Lanes, each run by one `implementer`; parallel only where lanes are independent |

## Lanes (Big mode)

A lane is a run of tasks in one part of the code that one `implementer` does in one go: `backend`,
`frontend`, `database`. Not one agent per task: one per lane, recreated when its context runs out.

- **L0 — contract, always sequential, committed first** when anything crosses a boundary: schema,
  API shape, shared types, error format. Each contract is a file. Executors never change it.
- **Parallel lanes only when they are really independent:** different owned paths, connected only through
  the L0 contract. Backend and frontend after L0 usually are. Two lanes that need the same file are one lane
  or run in order. More than 3 parallel lanes: split into several PRs.
- **5–8 tasks per lane-agent.** A lane with more tasks is still one lane; the orchestrator recreates its
  agent after each hand-off.

## Tasks

Each task: id (`T1`…), what to do, the ACs it closes, the test that proves it (the implementer writes it
with the code), and the narrow check command from the module's `AGENTS.md` (a `--filter`, not the whole
suite). Every AC maps to at least one task and one test, except a screen AC (what a persona sees in the app),
which may map to a **UI check scenario** instead: list those scenarios under `## UI check` in the plan
(AC, persona, route, what to see). **No end-to-end lane, task or test file**: the project has no e2e suite;
the main session's `ui-check` step covers the real app.

## Project rules the plan must carry

Read the root `AGENTS.md` and the `AGENTS.md` of every touched module; put their traps into the lane's
**Gotchas**. Always check:

- **Five statistics models:** a metric change touches all five `PlatformStatistics*` models until the metric
  registry exists, with a test per table (the `table-*` golden cases pin each table).
- **Golden snapshots:** list those the spec allows to change; every other one stays byte-identical.
- **No client strings in SQL:** new columns and filters go on an allow-list.
- **Migration:** new code goes into the target structure from
  [the migration spec](../../../docs/specs/2026-12-02-migration-to-target-architecture.md); legacy code is
  moved or deleted, never copied.
- **Skills per lane** come from the table in the root `AGENTS.md`; name at most two per lane.

## Reply

The plan path, the mode with one line why, the lanes with their dependencies and which run in parallel,
and any recommendation about the spec. The person approves the plan before execution starts.
