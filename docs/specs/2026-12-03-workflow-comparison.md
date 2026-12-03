---
id: SPEC-2026-12-03-workflow-comparison
status: draft
date: 2026-12-03
requirements: []
supersedes: none
depends-on: SPEC-2026-12-03-share-chart, SPEC-2026-12-03-what-changed (the two features that are run)
---

# Spec: comparing Workflow 1 and Workflow 2 on the same features

## Problem and why

The deck claims Workflow 2 ([workflow.md](../process/workflow.md), long sessions) costs about 30% less than
Workflow 1 ([workflow-1.md](../process/workflow-1.md), an agent per stage and task) at the same quality. It is
a hypothesis: no feature has been run through both. This spec says which features we run, how, what we
measure and what must be fixed first. An audit of both pipelines on 2026-12-03 found that neither can finish
a run on `main` as it is, and that the current cost meter would favour Workflow 2 whatever happens.

## Audit: what stops a run today

| # | Finding | Evidence | Hits |
|---|---|---|---|
| B1 | The running stack is from before the `frontend/` → `ui/` rename: `docker compose exec ui` says `service "ui" is not running`, so every `verify.sh --scope ui` and `--full` fails | `docker compose ps` shows `exchange-workshop-frontend-1` | both |
| B2 | Untracked `frontend/` (223 generated files) and `.claude/worktrees/` make `ship.sh` refuse ("commit or stash") and `check-owned-paths.sh` fail, so `verify.sh --full --plan` is red | `git status --porcelain`; `scripts/check-owned-paths.sh` reads `git ls-files --others` | both |
| B3 | There is no CI (`.github/` does not exist). The only PR check is CodeRabbit, which failed on PR #4. `ship.sh` ends with `gh pr checks --watch`, and the `/goal` condition "its checks are green" cannot be met | `ls .github`; `gh pr checks 4` | both |
| B4 | Both demo specs are `status: draft` with open `[NEEDS CLARIFICATION]` (1 and 3). `write-plan` and `wf1-planner` refuse them | the spec files | both |
| B5 | Parallel lanes in worktrees do not work: the compose project name is fixed and the containers mount the main checkout, so a worktree's `verify.sh` tests other code. Lanes already run in order (`DECISIONS.md`) | `docker-compose.yml:1` | Workflow 2 |
| B6 | `/workflow-1` always starts at the spec stage; there is no way to start it from an approved spec, so the two runs would implement two different specs | `.claude/skills/workflow-1/SKILL.md` | comparison |
| B7 | "What changed" AC-8 asks for an e2e click; the e2e mode is task T19 of the unfinished redesign phase B, and the Totals screen exists only in Storybook (`ui/src/router.js` still serves `ReportPage`) | `backlog.md`, the router | both |
| B8 | `wf1-implementer` may not touch stories, tests or screenshot baselines, but must keep `verify.sh --scope ui` green. A task that changes a screen makes the screenshot check red, and no Workflow 1 agent is told to update baselines | `wf1-implementer.md`, `wf1-test-writer.md`, `ui/AGENTS.md` | Workflow 1 |

## Audit: what would make the comparison unfair

| # | Finding | Why it matters |
|---|---|---|
| M1 | `workflow-retro` sums subagent tokens only; the ledger row says "main session not reported". Workflow 2 moves the spec, the plan and (in Small mode) all the code into the main session | Workflow 2 would look almost free. The meter must read every session's JSONL |
| M2 | The main session's model is whatever the person has selected (today the default is Fable 5.2); the `wf1-*` agents are pinned to Opus and Sonnet | Spec, plan and Small-mode code would be written by different models in the two runs |
| M3 | In Small mode Workflow 2 has no implementer: the main session (Opus) writes the code, where Workflow 1 uses Sonnet agents | Fewer tokens can still cost more dollars. Report dollars per model, not only tokens |
| M4 | `subagentPromptCacheTtl: "1h"` applies to every subagent. A 1-hour cache write is priced above a 5-minute one, and a `wf1-*` agent lives a few minutes | The setting made for Workflow 2 changes the price of Workflow 1. Record the 5m / 1h split |
| M5 | Each workflow is judged by its own reviewers (`reviewer` against `wf1-reviewer` + `wf1-verifier` + `wf1-pr-self-review`) | "Review rounds and Must count" compare two judges, not two results. One neutral judge is needed |
| M6 | One pair of runs; a model run varies by tens of percent from run to run, and the second run of a pair can read cache the first one wrote | One pair cannot confirm "−30%". It gives a direction |
| M7 | `verify.sh --full` takes about 15 minutes and runs at integration, after each fix round and again inside `ship.sh` | "Time to PR" mostly counts full checks, not agent work. Report agent time and check time apart |
| M8 | Workflow 1 does not run under `/goal`; Workflow 2 does | One can stop and wait for a person where the other goes on |
| M9 | The implementer hands off "near ~500k tokens" but cannot see its token count, and its model's context window may be smaller | The 150k against 500k question from the deck is not testable as written; out of scope here |

## Goals and non-goals

- Goal: two features, each run through both workflows from the same approved spec and the same commit, with
  one cost meter and one judge.
- Goal: a ledger row per run and one comparison table the deck can quote.
- Non-goal: changing either workflow's design. Only the fixes under *Before the first run* are allowed.
- Non-goal: merging any of the four branches. One winner per feature may be merged later by a person.
- Non-goal: the hand-off threshold experiment (M9) and parallel lanes (B5).

## The runs

The diagram shows one feature; both features follow it, with the order of the two runs swapped.

```mermaid
flowchart LR
    spec["Approved spec<br/>on main"] --> base["Tag cmp-base-X"]
    base --> w1["Branch cmp/X-wf1<br/>/workflow-1 from the plan stage"]
    base --> w2["Branch cmp/X-wf2<br/>/write-plan, /run-plan"]
    w1 --> stop1["Draft PR"]
    w2 --> stop2["Draft PR"]
    stop1 --> meter["Cost meter<br/>all session JSONL"]
    stop2 --> meter
    stop1 --> judge["Neutral judge<br/>same reviewer, Round 1/3"]
    stop2 --> judge
    meter --> row["Ledger rows<br/>and the comparison table"]
    judge --> row
```

| Feature | Spec | Size | What it tests | Order |
|---|---|---|---|---|
| A · Share chart | [share-chart](2026-12-03-share-chart.md), 12 ACs | Small, frontend only, Storybook on mocks | main session does the tasks (W2) against an agent pair per task (W1) | W1, then W2 |
| B · What changed | [what-changed](2026-12-03-what-changed.md), 17 ACs | Big: contract, backend, frontend | one implementer per lane (W2) against an agent pair per task (W1) | W2, then W1 |

A runs first and is also the pilot: B starts only after both A runs reached a draft PR.

## Acceptance criteria (EARS)

- **AC-1.** WHEN a feature is compared, both runs SHALL start from the same tag `cmp-base-<feature>`, which
  contains the approved spec, on branches `cmp/<feature>-wf1` and `cmp/<feature>-wf2`. _(observable:
  `git merge-base` of the two branches is the tag)_
- **AC-2.** The spec stage SHALL NOT be part of the measured run: the spec is approved once, by the person,
  before the tag. _(observable: no spec commit after the tag except `status:` changes)_
- **AC-3.** WHEN `/workflow-1` gets a path to an approved spec, it SHALL skip stage 1 and start at the plan.
  _(observable: the run report shows 0 `wf1-spec-creator` agents)_
- **AC-4.** Both runs SHALL use the same main-session model, written in the ledger row, and SHALL run one
  after the other in the main checkout, never at the same time. _(observable: ledger row)_
- **AC-5.** Both runs SHALL run under `/goal` with the same condition: backlog closed, `verify.sh --full
  --plan` ended with `VERIFY OK`, the review has no Must or 3 rounds are used, a draft PR is open; and the same
  budget. PR checks are not part of the condition. _(observable: the two `/goal` prompts)_
- **AC-6.** The cost meter SHALL read the JSONL of every session of a run, main session and subagents, and
  report per model: input, cache write 5m, cache write 1h, cache read and output tokens, the dollar cost at a
  price list kept in the script, and the number of agents per agent type. _(observable: the script's output
  for a run; its total covers the main session)_
- **AC-7.** WHERE a number is missing, the ledger row SHALL say "not reported"; nothing is estimated.
  _(observable: ledger row)_
- **AC-8.** Each run SHALL record: wall-clock time from the plan's first prompt to the draft PR, time inside
  `verify.sh`, the number of times a person had to answer, red cycles, review rounds and the Must count of
  its own gate. _(observable: `docs/retros/runs/<run>.json`)_
- **AC-9.** WHEN both runs of a feature are finished, one `reviewer` agent per branch SHALL review it as
  `Round 1/3` with the same brief; its tokens are not part of either run's cost. _(observable: two reports
  in `docs/retros/ledger/`)_
- **AC-10.** The comparison table SHALL show, per feature and workflow: dollars, tokens by class, agents,
  time, the judge's ACs done / partial / missing and Must count, and whether golden snapshots are unchanged.
  _(observable: `docs/retros/ledger/2026-12-workflow-comparison.md`)_
- **AC-11.** Workflow 2 is "not worse" on a feature WHEN its dollar cost is not higher and the judge finds
  no more Must findings and no more missing ACs than in the Workflow 1 branch. "−30%" is confirmed only if
  both features show at least 30% fewer dollars; otherwise the table says what it shows and that n = 2.
  _(observable: the verdict line under the table)_
- **AC-12.** IF a run stops on its budget or on `ROUNDS EXHAUSTED`, THEN it SHALL be recorded as stopped
  with the cost so far, and not rerun with a larger budget. _(observable: ledger row)_

## Before the first run

Done on 2026-12-03 (branch `fix/workflow-comparison-prereqs`):

| # | Fix | Closes |
|---|---|---|
| 1 | The stack was recreated on the current compose file; the `ui` service runs | B1 |
| 2 | The `frontend/` leftovers are deleted; `.claude/worktrees/` is in `.gitignore`; `git status` is clean | B2 |
| 3 | `ship.sh` watches PR checks only when `.github/workflows/` exists and ends with `SHIP OK`; the `/goal` condition of both workflows asks for that line. | B3 |
| 4 | `/workflow-1 <approved spec>` starts at the plan stage; it sets `/goal` with a budget; the dispatcher keeps paths and verdicts, not contents | B6, M8 |
| 5 | Workflow 1: implementer and test-writer run narrow checks only (the whole check runs once, at integration); the test-writer owns stories and the baselines of the screens a task lists | B8 |
| 6 | Both workflows run lanes and tasks in order in the main checkout; worktree isolation is off in this repository | B5 |
| 7 | `scripts/run-cost.sh`: the meter of AC-6; `workflow-retro` takes the run total from it | M1 |

Still open, for a person:

1. Answer the open questions of both feature specs and set `status: approved`. For "What changed", AC-8's
   observable becomes the story only; the e2e click moves to phase B. (B4, B7)
2. Pick the main-session model and the budgets (*Open questions* below). (M2)
3. A CI workflow that runs `verify.sh` is a separate task; until then `ship.sh` opens the PR and does not
   wait for checks. (B3)
4. Pilot check: after the first Workflow 1 run of feature A, read the 5m / 1h cache-write split of the
   `wf1-*` agents in the `run-cost.sh` table and write it into the ledger row. (M4)

## Numbers

None. No metric formula, aggregation, default filter or golden snapshot changes because of this spec; the
two feature specs carry their own *Numbers* sections.

## Edge cases

- A run needs a person at night → it waits; the wait is in wall-clock time and counted in AC-8.
- The second run of a pair starts within an hour of the first and reads its cache → accepted; the order is
  swapped between the features, and cache reads are reported apart.
- The two plans split the work differently → accepted: the plan is part of the workflow.
- A workflow bug stops a run (not the feature) → fix the workflow, restart that run from the tag, and record
  the aborted attempt and its cost.

## Access

Not applicable: no report or API response changes. Both feature specs keep exchange-only numbers away from
buyers and sellers, and the judge checks that on both branches.

## Open questions

- [NEEDS CLARIFICATION: which model runs the main session in both runs: Opus, as `workflow.md` says, or the
  person's default, Fable 5.2; recommended: Opus, so the table matches the documented workflow; owner: Ivan]
- [NEEDS CLARIFICATION: budget per run; recommended: A = 12 agents or 1 hour, B = 40 agents or 4 hours;
  owner: Ivan]
- [NEEDS CLARIFICATION: is one pair per feature enough for the workshop, or do we repeat feature A once more
  to see the spread; recommended: repeat A if time allows, it is the cheap one; owner: Ivan]
