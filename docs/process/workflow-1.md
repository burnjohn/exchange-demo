---
status: accepted
date: 2026-12-03
source: workshop-materials/README.md, workshop-materials/workflow-1.png (deck slide 17)
---

# Workflow 1: an agent per stage and per task (for comparison only)

The "factory" from workshop 1, kept in the repository so the same feature can be run through it and through
the default pipeline, [workflow.md](workflow.md) (Workflow 2), and the two runs compared. **It is not the
way work runs here.** Only a person starts it, with `/workflow-1 <request>`; its skill has
`disable-model-invocation: true`, and every `wf1-*` agent's description says it runs only as a stage of
`/workflow-1`. The difference between the two workflows: [workshop-materials/README.md](../../workshop-materials/README.md).

```mermaid
flowchart LR
    SC["wf1-spec-creator<br/>Opus"] -->|person approves| PL["wf1-planner<br/>Opus"]
    PL -->|person approves| IM["wf1-implementer<br/>new per task, code only"]
    IM --> TW["wf1-test-writer<br/>new per task, tests from ACs"]
    TW -->|red, max 3 cycles| IM
    TW -->|next task| IM
    TW --> V["verify.sh --full<br/>main session"]
    V --> RV["wf1-reviewer + wf1-verifier<br/>read-only, max 3 rounds"]
    RV -->|Must| IM
    RV --> PR["wf1-pr-self-review<br/>GO / NO-GO"]
    PR --> SH[scripts/ship.sh]
```

## Who does what

| Stage | Who | Model | Preloaded skills | Output |
|---|---|---|---|---|
| Orchestration | main session, skill `/workflow-1` | — | — | dispatches agents, moves reports into files; writes nothing itself |
| Spec | `wf1-spec-creator` | Opus | 6 | `docs/specs/YYYY-MM-DD-<slug>.md` |
| Plan | `wf1-planner` | Opus | 7 | `docs/plans/YYYY-MM-DD-<slug>.md`, tasks in `backlog.md` |
| Code | `wf1-implementer`, a new one per task | Sonnet | 8 | production code only; narrow checks |
| Tests | `wf1-test-writer`, a new one per task | Sonnet | 6 | tests from the ACs, for code it did not write; stories and screenshot baselines of a UI task |
| Review | `wf1-reviewer` (code, architecture) + `wf1-verifier` (ACs) | Opus | 7 + 6 | `docs/plans/<plan>.review.md` |
| Before push | `wf1-pr-self-review` | Opus | 6 | `docs/plans/<plan>.self-review.md`: GO / NO-GO |
| Push and PR | `scripts/ship.sh` | — | — | PR, CI watch |

The agents are in `.claude/agents/wf1-*.md`, the stages in `.claude/skills/workflow-1/SKILL.md`. The person
comes in only at the gates: spec approval, plan approval, and a decision when review rounds or red cycles
run out.

## What is the same as in Workflow 2, on purpose

So that the comparison measures the workflow and not something else, both use the same working files
(`docs/specs/`, `docs/plans/`, `backlog.md`, `DECISIONS.md`, `<plan>.review.md`), the same review rules
(`review-rules`: Must / Should / Consider, at most 3 rounds), the same checks (`scripts/verify.sh`, golden
snapshots) and the same `scripts/ship.sh`.

## What differs

| | Workflow 1 (`/workflow-1`) | Workflow 2 ([workflow.md](workflow.md)) |
|---|---|---|
| Spec and plan | Opus subagents | main session, `/clear` between them |
| Unit of work | a new agent per task | an agent per plan lane, 5–8 tasks |
| Tests | separate `wf1-test-writer` | the implementer writes them with the code |
| Review | `wf1-reviewer` + `wf1-verifier` | one `reviewer` |
| Gate before push | `wf1-pr-self-review` agent, then `ship.sh` | `ship.sh` only |
| Preloaded skills per agent | 6–9 | 1–2 |

The README's "prompt hook with several agents" before push is an agent here, not a hook: a hook in
`.claude/settings.json` would also fire in Workflow 2 and change it.

## Comparing a run

Run the same feature through both, each on its own branch from the same base and from the same approved
spec: `/workflow-1 docs/specs/<spec>.md` starts at the plan stage. The runs, the budget and what is measured
are in [the comparison spec](../specs/2026-12-03-workflow-comparison.md); the cost of a run comes from
`scripts/run-cost.sh`. Then run `/workflow-retro` on each run and compare: tokens and cache writes,
number of agents per stage, time to PR, review rounds and Must count, golden snapshots unchanged and 0
regressions (the *How we decide* paragraph of [workshop-materials/README.md](../../workshop-materials/README.md)).
