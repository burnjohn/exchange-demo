---
name: workflow-1
description: "Runs a feature through Workflow 1, the 'factory' from workshop 1 (an agent per stage and per task), so it can be compared with the default pipeline of docs/process/workflow.md. Demo and comparison only: started by a person with /workflow-1, never automatically."
disable-model-invocation: true
argument-hint: "<request, or the path of an approved spec to start from the plan>"
---

# Workflow 1: an agent per stage and per task

The "factory" of [docs/process/workflow-1.md](../../../docs/process/workflow-1.md). It exists to be
**compared** with the default pipeline ([docs/process/workflow.md](../../../docs/process/workflow.md)), so
it is run only when a person types `/workflow-1`. Do not use it for everyday work and do not mix its agents
with `implementer` or `reviewer`.

You, the main session, are a **dispatcher**: you write no spec, plan, code or tests yourself. You start the
`wf1-*` agents in order, pass each a brief of paths, move their reports into files, and stop at the gates.
No agent starts another agent.

Request: $ARGUMENTS

## Start

- **The request is the path of a spec with `status: approved`** and no `NEEDS CLARIFICATION`: skip stage 1 and
  Gate 1 and start at stage 2. This is how a comparison run starts, so that both workflows build the same
  spec. Start no `wf1-spec-creator`.
- **Branch.** Work on a feature branch, never on `main`.
- **Goal and budget.** The run is long and you must not stop between tasks. After Gate 2, set the goal, with
  the budget the person gave (ask once if they gave none):

  ```text
  /goal backlog.md has no open tasks for <plan> (contents shown);
  scripts/verify.sh --full --plan <plan> ended with VERIFY OK (output shown);
  the review report has no Must finding, OR 3 review rounds are used up;
  scripts/ship.sh ended with SHIP OK (output shown).
  Budget: at most <N> agents or <X> hours, then stop and write a report.
  ```

- **Keep your own context small.** You hold paths and verdicts, not contents: never read the code, the diff
  or a test file yourself, and never paste an agent's report into the next agent's brief. From a
  `verify.sh` run keep the last 30 lines.

## Stages and their files

| # | Stage | Agent (fresh each time) | Output |
|---|---|---|---|
| 1 | Spec | `wf1-spec-creator` | `docs/specs/YYYY-MM-DD-<slug>.md` |
| — | **Gate 1:** person approves the spec | — | `status: approved` |
| 2 | Plan | `wf1-planner` | `docs/plans/YYYY-MM-DD-<slug>.md`, tasks in `backlog.md` |
| — | **Gate 2:** person approves the plan | — | `status: approved`, `base: <sha>` |
| 3 | Code, per task | `wf1-implementer` × N (one per task) | production code |
| 4 | Tests, per task | `wf1-test-writer` × N (one per task) | tests, task ticked in `backlog.md` |
| — | Integration | you | `scripts/verify.sh --full --plan <plan>` output |
| 5 | Review, ≤ 3 rounds | `wf1-reviewer` + `wf1-verifier` | `docs/plans/<plan>.review.md` |
| 6 | Before push | `wf1-pr-self-review` | `docs/plans/<plan>.self-review.md` (GO / NO-GO) |
| 7 | Push and PR | `scripts/ship.sh --plan <plan>` | PR, CI watch |

## 1. Spec

Start `wf1-spec-creator` with: the request, the spec path. When it returns questions, ask the person
(`AskUserQuestion`, its recommended defaults first), then start a **new** `wf1-spec-creator` with the spec
path and the answers. Repeat until `grep -n "NEEDS CLARIFICATION" <spec>` finds nothing.

**Gate 1.** Show the spec path and its ACs; the person approves (you set `status: approved`) or asks for
changes (a new `wf1-spec-creator` with their comment). Commit the spec.

## 2. Plan

Start `wf1-planner` with the spec path and the plan path. **Gate 2.** The person approves the plan; set
`status: approved`, commit spec and plan, write that commit into the plan as `base: <sha>`.

## 3–4. Per task: implementer, then test-writer

For each open task in the plan's section of `backlog.md`, in order:

1. Start a **new** `wf1-implementer`: spec path, plan path, task id. Nothing from earlier agents. Tasks run
   one at a time, in the plan's order, in this checkout: no parallel agents and no `isolation: worktree`
   (the Docker stack mounts the main checkout).
2. Copy its `## Decisions I made` into `DECISIONS.md` under `## Current run (<slug>, workflow-1)`, in the
   file's entry format (`scripts/ship.sh` copies that section into the PR body).
3. Start a **new** `wf1-test-writer`: spec path, plan path, task id. Never the implementer's report.
4. Green → the task is ticked; commit it (`feat|fix(<scope>): T<n> …`).
   Red → start a new `wf1-implementer` with the task id and the failing test output, then a new
   `wf1-test-writer`. **At most 3 cycles per task**; after that stop and ask the person.
   Blocked → ask the person; record the answer in `DECISIONS.md`.

Count the agents you start; the count is part of the comparison.

## Integration

This is the first run of the whole check: the per-task agents ran only narrow commands. Run
`scripts/verify.sh --full --plan <plan>` yourself, on a clean tree, and note the commit it ran on
(`git rev-parse HEAD`) as `verified: <sha>`: the output itself carries no commit. Red → a new task in `backlog.md` for the failing part,
then stages 3–4 for it.

## 5. Review: reviewer + verifier, at most 3 rounds

Start `wf1-reviewer` and `wf1-verifier` in parallel, each with: `Round n/3`, the spec, the plan, the base
ref, the `verify.sh --full` output and `DECISIONS.md`. Append the round to `docs/plans/<plan>.review.md`
in the shape `scripts/ship.sh` reads (it counts `# Review: … round n` headings and takes the **last**
`Verdict:` line):

```
# Review: <feature>, round <n>
<wf1-reviewer report: ## Code and architecture … Verdict: …>
<wf1-verifier report: ## Acceptance criteria … Verdict: …>
Verdict: <the worse of the two: ROUNDS EXHAUSTED > FIX NEEDED > PASS>
```

You count the rounds; never a fourth.

- **Must** (from either) → new tasks in `backlog.md` → stages 3–4 → `verify.sh --full` → next round with
  only the fix diff and the earlier findings.
- **Should** → fixed in round 1 only; later rounds treat it as Consider.
- **Consider** → listed in the PR, not fixed.
- Both `PASS` → stage 6. `ROUNDS EXHAUSTED` → stop; the person decides (fix by hand, a draft PR with
  `scripts/ship.sh --plan <plan> --draft`, or drop it).

## 6. PR self-review

Start `wf1-pr-self-review` with the spec, plan, base ref, review file, the last `verify.sh --full` output
with its `verified: <sha>`, and `DECISIONS.md`. Save its report to `docs/plans/<plan>.self-review.md` and
commit it; **never append it to `<plan>.review.md`** (`ship.sh` takes that file's last `Verdict:` line). `NO-GO` → its reasons become tasks (stages 3–4) and you run it again, at most twice;
then the person decides. `GO` → stage 7.

## 7. Ship

`scripts/ship.sh --plan <plan>` (add `--draft` in a comparison run). Its last line is `SHIP OK`. Never merge.

## End

Report: the agents started per stage (spec-creator, planner, implementer, test-writer, reviewer,
verifier, pr-self-review), the red cycles per task, review rounds and Must count, time to PR, the PR link.
These are the Workflow 1 side of the comparison; the cost comes from
`scripts/run-cost.sh` (this session's id), not from your own count of tokens. Delete the plan's tasks from `backlog.md`. Offer
`/workflow-retro` for this run; do not run it unasked.
