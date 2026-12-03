# Workshop materials

Workshop 2 deck: **[SDD in practice: features on exchange and run reviews](https://claude.ai/artifact/WtpH19gmuNgXhQi2XDETHe)**.
Block 2 of the deck (slides 16–23) compares the 2 development workflows: [Workflow 1](https://claude.ai/artifact/WtpH19gmuNgXhQi2XDETHe#s17), [Workflow 2](https://claude.ai/artifact/WtpH19gmuNgXhQi2XDETHe#s19).

The workflow this repo runs today is Workflow 2, described in [docs/process/workflow.md](../docs/process/workflow.md).

## Workflow 1: an agent per stage and per task

![Workflow 1: a separate agent for every stage and task](workflow-1.png)

The "factory" from workshop 1. Every stage is its own subagent: `spec-creator` (Opus) → `planner` (Opus) →
a new `implementer` for every task → a separate `test-writer` → `reviewer` + `verifier` (read-only) →
`pr-self-review` agent before push.

- **Strong side:** each agent sees only its task, and whoever wrote the code doesn't write its tests.
  It runs for a long time without a person (big features, overnight runs, many parallel tasks); a person
  comes in only at the gates.
- **Cost:** every agent starts from zero. It gets to know the project again (5–10 tool calls) and writes
  its prompt prefix to the cache again (AGENTS.md, plan and 6–9 preloaded skills, ≈ 20k tokens, at ×1.25
  the input price).
- **Our MVP run:** 84 agents for 68 tasks, 204M input tokens. Cache writes were ~60% of the cost, cache
  reads ~35%, model output ~4%. `test-writer` alone used 41% of the tokens.
- **Run it here:** `/workflow-1 <request>` runs a feature through this workflow with the `wf1-*` agents, for a
  comparison with Workflow 2. Only a person starts it: [docs/process/workflow-1.md](../docs/process/workflow-1.md).

## Workflow 2: long sessions

![Workflow 2: which stages now go together](workflow-2.png)

Same scheme, but stages are merged so fewer agents start and fewer prefixes get written:

| Stage | Workflow 1 | Workflow 2 | Why |
|---|---|---|---|
| 1 · Spec and plan | 2 Opus subagents | 2 sessions in the main thread: `/write-spec`, `/clear`, `/write-plan` | main-session cache lives 1 h, a subagent's 5 min; hand-off only through files |
| 2 · Code and tests | new `implementer` per task + `test-writer` | 1 `implementer` per plan lane, 5–8 tasks, writes code **and** tests, `verify.sh --scope` after each task | the agent learns the project once; no 41% `test-writer` bill |
| 3 · Review | `reviewer` + `verifier`, 2 agents | 1 `reviewer` with `review-rules`: ACs done / partial / missing, code, architecture | 1 read of the diff instead of 2; Must blocks the PR, up to 3 rounds |
| 4 · Before push | `pr-self-review` agent | `verify.sh --full` (types, lint, tests, golden snapshots) + `ship.sh` | the checks are the same every time, no model needed |

Also: 1–2 preloaded skills per agent instead of 6–9 (the agent calls the rest itself).

**Hand-off** is what makes it work. Before stopping, the implementer adds a line to `backlog.md`: what is
done, what is next, what to watch out for. The main session moves "Decisions I made" to `DECISIONS.md` and
starts a fresh implementer with a brief from `brief.sh`. Hand-off happens after 5–8 tasks, at ~500k
context, after 5 failed attempts on a task, or when a contract or file outside the lane is missing. A fresh
agent, not `resume`: resume brings back the whole old context with its mistakes.

## The difference in one table

| | Workflow 1 | Workflow 2 |
|---|---|---|
| Unit of work | agent per task | agent per plan lane (stage) |
| Spec and plan | Opus subagents | main session, `/clear` between them |
| Tests | separate `test-writer` | implementer writes them with the code |
| Review | reviewer + verifier + pr-self-review | 1 reviewer, Must / Should / Consider |
| Gate before push | prompt hook with several agents | `verify.sh`: a script, not a model |
| Best for | big autonomous features, overnight runs | everyday features where token cost matters |
| Expected cost | baseline | ~30% fewer tokens: a hypothesis, not measured yet |

**Trade-offs.** Workflow 2 is not free either: every turn of a long session re-reads the whole context from
the cache (≈ $0.035 per turn at 150k, ≈ $0.12 at 500k), and a session idle past the cache TTL rewrites it
all. Hand-off too often eats the savings; too rarely, the session gets expensive and can lose details.
Quality held up to 500–600k in our runs; that is a limit, not a target.

**How we decide.** Workflow 2 stays only if the ledger shows it: the same feature run in both workflows,
comparing tokens and cache writes, number of agents, time to PR, review rounds and Must count, with the
same reviewer and golden snapshots and 0 regressions.
