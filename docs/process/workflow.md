---
status: accepted
date: 2026-12-02
source: ai-course/knowledge-base/07-new-approach-instead-of-factories.md, 06-top-now.md §3, §5, §11
---

# Development workflow: a main session and a few helpers

Not a factory with an agent per task. **One main session does the work**, under `/goal`, with memory in
files. **Deterministic checks** (`scripts/verify.sh`) guarantee what scripts can check. **Short clean
sessions** do what only a fresh pair of eyes can: an `implementer` per lane when the work is big, and one
`reviewer` at the gate. A person decides twice: they approve the spec and the plan, and later they review
a PR whose CI is green.

```mermaid
flowchart LR
    SP["Spec<br/>/write-spec<br/>main session"] -->|person approves, /clear| PL["Plan<br/>/write-plan<br/>main session"]
    PL -->|person approves| RUN{"/run-plan<br/>under /goal"}
    RUN -->|Quick / Small| MS[main session<br/>does the tasks]
    RUN -->|Big| L0[L0 contract<br/>implementer]
    L0 --> L1[L1 backend<br/>implementer]
    L0 --> L2[L2 frontend<br/>implementer]
    L1 -. hand-off .-> L1
    MS --> V["verify.sh --full<br/>main session"]
    L1 --> V
    L2 --> V
    V --> UC["UI check<br/>main session, Playwright MCP"]
    UC --> R["reviewer<br/>clean, read-only"]
    R -->|Must, max 3 rounds| RUN
    R --> SH[scripts/ship.sh]
```

## Who does what

| Step | Who | Model, effort | Output |
|---|---|---|---|
| Spec | main session, skill `write-spec` | Opus, high | `docs/specs/YYYY-MM-DD-<slug>.md` |
| Plan | main session after `/clear`, skill `write-plan` | Opus, high | `docs/plans/YYYY-MM-DD-<slug>.md`, lanes in `backlog.md` |
| Orchestration | main session, skill `run-plan`, under `/goal` | Opus, high | `backlog.md`, `DECISIONS.md`, integration, long checks |
| UI check | main session, skill `ui-check`, Playwright MCP | Opus, high | `docs/plans/<plan>.ui-check.md` + screenshots |
| Lane | `implementer` agent, one per lane, recreated on hand-off | Sonnet, medium | code **and its tests**, inside the lane's owned paths |
| Gate | `reviewer` agent, once per branch | Opus, high | review report: ACs + findings Must / Should / Consider |
| Ship | `scripts/ship.sh` | — | push, PR, CI watch |
| Docs sync | a separate run after merge | Sonnet, low | a docs PR |
| Retro | `/workflow-retro`, only when a person asks | — | `docs/retros/` |

Spec and plan are written in the main session, not by subagents: the person can answer questions, the main
session's cache lives an hour (a subagent's five minutes), and `/clear` between them makes the plan depend
on the spec file, not on the conversation.

## Modes

| Mode | When | How |
|---|---|---|
| **Quick** | 1–3 files, no contract or schema change | The main session fixes it, runs `verify.sh --scope …`. No spec file, no subagents |
| **Small** | up to ~10 tasks, one layer or a short chain | Spec (or ACs in the task), plan, the main session works through `backlog.md` itself, then one `reviewer` |
| **Big** | ~10+ tasks, or backend + frontend + database | Full spec and plan with lanes; an `implementer` per lane; one `reviewer` |

The plan records the mode and why.

## Lanes and the implementer

- **One agent per lane, not per task.** A lane is a run of tasks in one part of the code (backend,
  frontend, database). Its `implementer` writes each task's code together with its tests, runs the narrow
  check, ticks the task in `backlog.md`.
- **L0 first.** Anything that crosses a boundary (schema, API shape, shared types) is a contract file
  written in L0 and committed before other lanes start. Executors never change a contract.
- **Parallel only when lanes are really independent:** owned paths do not overlap and the lanes meet only
  through L0's contracts. Each parallel `implementer` runs with `isolation: worktree`. Otherwise lanes run
  in order. More than 3 parallel lanes means several PRs. **In this repository lanes always run in order:**
  the compose project name is fixed and the containers mount the main checkout, so a worktree cannot run
  `verify.sh` on its own code.
- **The brief is files, not history:** `scripts/brief.sh <plan> <lane>` prints the lane block and the lane's
  backlog section; the main session adds nothing else.
- **No agent starts agents.** `implementer` and `reviewer` have no `Agent` tool.
- **Skills:** each agent preloads one or two (`implementer`: `security`, `phpunit-testing`; `reviewer`:
  `review-rules`, `onion-architecture`) and loads the stack skills its lane names with `Skill`.

### When an implementer runs out of room

An `implementer` stops and writes a hand-off line under its lane in `backlog.md` when it closed 5–8 tasks,
its context was compacted or is near ~500k tokens, a task stayed red after 5 attempts, or it is blocked.
The main session reads the report, copies the decisions into `DECISIONS.md`, resolves a block if there is
one, and starts a **fresh** `implementer` for the same lane with a new brief. A resumed agent would carry
its full context back, so it is never resumed.

**Why ~500k and not less.** The knowledge base has no measured limit: `07-new-approach-instead-of-factories.md`
suggests ~120k as an untested hypothesis about cost, and the community keeps contexts under ~500k
(`02-practices.md` §7). We start at ~500k and set `subagentPromptCacheTtl: "1h"` in `.claude/settings.json`,
so a large implementer context is not rewritten into the cache after every pause longer than five minutes
(the default for subagents). The 1h TTL is ignored while a subscription is in overage. Revisit the number
after the first runs with `/workflow-retro`: context size per agent, cost, and whether quality dropped.

## Checks

- `scripts/verify.sh --scope backend|ui|db` is the implementer's check after each task (after the
  task's narrow test command). It ends with `VERIFY OK` only if every step passed and tests really ran.
- `scripts/verify.sh --full --plan <plan>` (all scopes, golden snapshots, owned paths) is run by the main
  session at integration. Long runs stay in the main session.
- `scripts/check-owned-paths.sh <plan>` fails when the branch touched files outside the lanes' owned paths.

## The UI check (no end-to-end suite)

The project has **no end-to-end tests**: no lane, task or file writes them. What a person sees in the real app
is checked by one step instead: after `verify.sh --full` is green, the main session runs the `ui-check` skill.
It opens the running, seeded stack (`make up`, http://localhost:8080) through the Playwright MCP
(`.mcp.json`), walks the spec's screen scenarios as each persona and writes `docs/plans/<plan>.ui-check.md`:
a pass/fail row per scenario with what it saw, and screenshots. A `fail` goes back to the owning lane as a
task. The reviewer takes a `pass` row as the evidence for a screen AC. Backend-only changes skip the step and
say so in the report.

## The gate: one reviewer

One `reviewer` replaces a plan verifier, a code reviewer and an architecture reviewer. Clean context, read
only. Input: the spec, the plan, the contracts, the base ref for the diff, the `verify.sh --full` output, the
UI check report and `DECISIONS.md`. It follows the `review-rules` skill: every AC `done` / `partial` / `missing` with evidence,
the project's hard rules, code and architecture, each finding proven with a failing input.

| Severity | Effect |
|---|---|
| **Must** | Blocks the PR; becomes a task for the owning lane |
| **Should** | Fixed in round 1 only, then downgraded to Consider |
| **Consider** | Listed in the PR, not fixed |

**At most 3 rounds per branch.** The main session counts them and passes `Round n/3` in the brief; the
reviewer refuses a fourth. Rounds 2 and 3 see only the fix diff and the earlier findings. If Must findings
are still open after round 3, the verdict is `ROUNDS EXHAUSTED`: the run stops, the person decides, and
`scripts/ship.sh` opens only a draft PR. The reviewer fixes nothing.

## `/goal`

The main session runs `/run-plan` under `/goal`. The evaluator sees only the conversation, so the condition
demands shown output, and the prompt carries a budget (the Stop hook cannot tell an exhausted limit from
unfinished work). The exact condition is in the `run-plan` skill.

## Working files and their life

| File | Written by | After merge |
|---|---|---|
| `docs/specs/*.md` | main session + person | Its current behavior and contracts go into the module docs; the spec is archived |
| `docs/plans/*.md`, `*.review.md`, `*.ui-check.md` | main session, reviewer | Deleted; leftovers move to `backlog.md` |
| `backlog.md` | main session; implementers tick their lane and write hand-offs | The run's lines are removed |
| `DECISIONS.md` | main session, from the implementers' decisions blocks | Lasting ones become ADRs or PDRs; the run's section is cleared |
| `INSIGHTS.md` | main session, from the agents' *insight candidates* | Curated at retro: a checkable insight becomes a lint rule or a test |

## Measure before keeping

Every change to this process (a prompt rule, a skill, parallel lanes against one) is kept only after a
comparison run: `/workflow-retro` on both and a row in the retro ledger. Most retro "improvements" change
nothing.
