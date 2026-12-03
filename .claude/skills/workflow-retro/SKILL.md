---
name: workflow-retro
description: "Produces an agent-orchestration retrospective for a multi-agent workflow run — total tokens, agent order, per-phase breakdown, handoff efficiency, and concrete recommendations. Distinct from engineering-insights, which logs code/engineering lessons to a module's INSIGHTS.md, not orchestration performance. Also proposes (never applies) INSIGHTS.md curation."
when_to_use: "The user says 'run a retro', 'how did that workflow go', 'retro this run', or invokes /workflow-retro, right after a multi-agent run (e.g. a spec → plan → implement → verify run from docs/process/workflow.md), or when the user asks to curate INSIGHTS.md. NOT for logging a code/engineering lesson — that's engineering-insights. NOT for reviewing code quality, architecture, or security — that's the reviewer agent / /security-review / /code-review. Never runs automatically."
version: 1.1.0
user-invocable: true
---

# Workflow Retro

Produces a retrospective on how a multi-agent workflow run went —
orchestration performance (tokens, agent order, handoff efficiency,
recommendations) — not code lessons. The pipeline it reports on is the one
described in the root `AGENTS.md` (agents in `.claude/agents/`, when present).

Design rationale: [README.md](README.md).

## Step 0 — confirm manual invocation and scope

This skill only runs when explicitly invoked — never automatically, never as
an "at the end of every session" habit, regardless of how the run went.

Name the workflow run being retro'd: which agents ran, in roughly what
order, and what artifact (if any) it produced. State the mode: base, or
`--deep` (Step 6).

**Refuse to infer a run from a conversation that dispatched no agents.** If
the current conversation's history contains no `Agent`/`SendMessage` calls to
retro, say so and stop — do not emit an empty or fabricated retrospective.

## Step 1 — reconstruct the timeline (in-context)

Walk the orchestrator's own history of `Agent`/`SendMessage` calls, in the
order they happened. For each entry, record:

- **Agent name** (e.g. `implementer`, `reviewer`).
- **Dispatch kind** — `Agent` (fresh dispatch, cold context) or `SendMessage`
  (continuation of an already-dispatched instance).
- **One-line purpose** — what this dispatch was for.
- **Usage** — `subagent_tokens`, `tool_uses`, `duration_ms` from the
  dispatch's reported `usage` block. If a dispatch has no `usage` reported,
  record it as `not reported` — never estimate (see "must not do" below).
- **Outcome** — finished artifact (name it), stop-and-ask
  (`AskUserQuestion` round), or gate verdict (e.g. `PASS`/`INCOMPLETE`).

This is the raw material every later step reads from. Do not skip a dispatch
because it looks minor — a short `SendMessage` continuation still counts as
a timeline entry.

## Step 2 — totals and per-phase breakdown

**The run total comes from `scripts/run-cost.sh <session-id>…`, not from the dispatches' `usage` blocks:**
it reads the transcripts of the main session and of every subagent and prints tokens by class (input,
cache write 5m / 1h, cache read, output), the API price and the agents per type. The `usage` blocks cover
subagents only, and a pipeline that works in the main session would look free. Put the script's table into
the retro and its `RUN COST` line into `run.json`. If the script cannot find the session, the total is
`not reported`. Use the dispatches' `usage` only for the per-dispatch timeline of Step 1.

Sum `subagent_tokens` across the whole run for a session total. Group
dispatches into phases (e.g. one phase per agent, or per named stage in the
pipeline) and produce a per-phase token/tool-use/duration table.

Flag any phase that consumed roughly **30% or more of the session total**,
or whose token spend looks disproportionate to the size of its output — call
this out explicitly, it's usually the single most decision-changing number
in the report.

## Step 3 — signals

Derive these from the Step 1 timeline, each reported as a **heuristic**, not
a certainty, with the evidence cited:

1. **Handoff efficiency.** Flag a fresh `Agent` dispatch to an agent that had
   already run earlier in the same timeline, where a `SendMessage`
   continuation to the existing instance would have resumed its context
   instead (a fresh call throws away the context that agent already
   gathered). Cite the
   two call sites (the earlier dispatch and the later fresh one) as evidence;
   never assert this as certain — the orchestrator's own transcript can be
   ambiguous about whether a fresh dispatch was actually warranted (e.g. a
   genuinely new task for the same agent type).
2. **Clarification rounds per agent.** A plain count of stop-and-resume /
   `AskUserQuestion` round-trips before each agent produced a finished
   artifact or verdict.
3. **Artifact rework/thrash (transcript-only form).** How many times a given
   output path (e.g. a specific file) appears as written or edited across
   reports in *this* session. This is the cheap, transcript-only signal;
   reconstructing *why* a decision was reversed needs git history or raw
   transcripts and belongs to deep mode (Step 6), not here.
4. **Duplicated or re-derived information.** The same file read, or the same
   fact established, by two different agents in this timeline — a sign a
   handoff should have carried more context forward.
5. **Mandatory steps (AGENTS.md "Every task").** For each implementing agent
   and for the orchestrator: did it record an insight or say "no new
   insights"; did every task that changed code end with `## Decisions I made`?
   Count misses. If the same step is missed in 3 of the last 10 runs (read the
   ledger), recommend enforcing it with a Stop hook (`Target:` `.claude/settings.json`).
6. **Misses.** Something a later phase had to discover for itself that an
   earlier phase should already have surfaced or handed off.

## Step 4 — recommendations

Every recommendation is concrete, never generic advice, enforced by
construction: it must carry a **`Target`** field — an exact file path (e.g.
`docs/process/workflow.md`, `.claude/agents/implementer.md`) — the concrete change proposed, and
the Step 3 signal that justifies it. No `Target`, not a recommendation. Pass
bar and examples: [examples.md](examples.md).

**Insights curation.** Read the `INSIGHTS.md` of every module the run
touched (`backend/`, `ui/`, `database/`). Propose, as recommendations with a `Target`:

- **convert** an entry into a system improvement: a rule in that module's
  `AGENTS.md`, a doc in `docs/`, a skill change, a check in `checks/`, or a
  code fix with its own spec or bugfix (quote the entry heading; the `Target`
  is the file to change);
- **remove** an entry that is stale or has been converted;
- **flag** a file that is over ~300 lines.

Never apply these yourself: a person decides and edits.

**Before writing**, list `docs/retros/ledger/` and read the Recommendations
section of the **two most recent** existing entries (by filename date, most
recent first). If a recommendation here repeats one already made in either
of those two, mark it `RECURRING (Nth run)` instead of restating it as new.

## Step 5 — write the ledger and report to chat

`Write` the ledger file to
`docs/retros/ledger/YYYY-MM-DD-<slug>.md` (today's date, a short slug for the
run being retro'd). **Never overwrite an existing path** — if a file at that
exact path already exists, disambiguate with `-2`, `-3`, etc. Never `Edit` an
existing ledger entry.

Also `Write` a machine-readable run record to
`docs/retros/runs/YYYY-MM-DD-<slug>.json` (same slug, same no-overwrite
rule) with these fields; use `null` for anything not reported, never a guess:

```json
{
  "ticket": "UC-03 by-company report",
  "mode": "full | short | verify",
  "stages_min": {"spec": 0, "plan": 0, "implement": 0, "verify": 0, "docs": 0},
  "elapsed_to_pr_ready_min": 0,
  "human_active_min": null,
  "tokens": 0,
  "model_cost_usd": null,
  "loops_back": 0,
  "human_interventions": [{"stage": "plan", "reason": "..."}],
  "first_pass_verify": true,
  "merged": null,
  "rework_after_merge": null
}
```

Then show a short summary in the conversation: session totals, agent order,
and the top 2-3 recommendations. Both outputs are required — the ledger file
alone is not sufficient, and neither is a chat-only summary.

## Step 6 — deep mode (`--deep`, optional)

Same steps as above, plus: for each transcript worth a closer look, dispatch
one `researcher` subagent (read-only —
`Read, Grep, Glob, Bash, WebFetch, WebSearch`) per transcript, instructed
to extract fields with `Bash` (`jq`/`grep`/`wc`) — never to `Read` the JSONL
file whole — and to return a bounded digest under a stated line budget. **The
orchestrator's own context must never read one of these transcript files
directly** — that dispatch, and its bounded-digest contract, is the only
sanctioned way this skill touches raw transcript content.

The transcript path the `Agent` tool itself reports is the primary source.
A machine-local fallback path may exist under `~/.claude/projects/`, but it
is not portable across machines and reading it may prompt for permission;
treat it as best-effort only. If no usable transcript path is available,
say so explicitly and degrade to base mode rather than fail the run.

## What this skill must not do

- Never run automatically, and never suggest or configure an automatic
  trigger — this skill is manual-only, stated twice by the product owner.
- Never write to any module's `INSIGHTS.md` or `AGENTS.md` — writing insights
  belongs to `engineering-insights`, and promoting them belongs to a person.
  This skill only proposes curation.
- Never write to `docs/specs/` or `docs/plans/` — this skill produces a
  distinct artifact class (a ledger entry and a run record), never a spec or
  a plan.
- Never review code quality, architecture, or security — that is the
  reviewer agent, `/security-review`, `/code-review`, none of which
  this skill substitutes for.
- Never invent token numbers. A phase or dispatch with no reported `usage`
  is marked `not reported`, never estimated or guessed.
- Never paste raw transcript text, prompts, secrets, or file contents into
  the ledger — numbers, short quotes, and file paths only.
- Never overwrite an existing ledger file — disambiguate the filename
  instead.
