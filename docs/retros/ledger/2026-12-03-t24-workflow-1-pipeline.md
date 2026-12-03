# Retro: T-24, Workflow 1 next to the current pipeline (PR #4)

Mode: base. Run under the Jarvis worker (spec → plan → Small mode → review gate → PR). The main session
wrote context, spec, plan and all 11 files itself; it dispatched 2 agents, both `reviewer` (the Jarvis
review gate). Artifact: draft PR #4, head `0a7d7d8`.

## Timeline

| # | Agent | Kind | Purpose | Tokens | Tool uses | Duration | Outcome |
|---|---|---|---|---|---|---|---|
| 1 | reviewer | Agent | Round 1/3: every AC + code and fit with `ship.sh` / `check-owned-paths.sh` | 82,450 | 19 | 107.6 s | FIX NEEDED: 0 Must, 3 Should, 1 Consider |
| 2 | reviewer | Agent | Round 2/3: only the fix diff `cd34ac8..0a7d7d8` | 38,547 | 7 | 41.7 s | PASS, 1 Consider |

## Totals and phases

| Phase | Agents | Tokens | Tool uses | Duration | Share |
|---|---|---|---|---|---|
| Context, spec, plan (main session) | 0 | not reported | not reported | not reported | — |
| Implementation (main session, Small) | 0 | not reported | not reported | not reported | — |
| Review round 1 | 1 | 82,450 | 19 | 107.6 s | 68% of subagent tokens |
| Review round 2 | 1 | 38,547 | 7 | 41.7 s | 32% |
| **Subagents total** | 2 | **120,997** | 26 | 149.3 s | |

The main session's token use is not reported in the conversation. Engine budget meters at the end of each run were:
$0.81 (Context), $0.34 (spec and plan), $3.28 (implementation, review, PR). Total ≈ $4.43.

**Flag:** review round 1 used 68% of subagent tokens. That is reasonable for a first full read (11 files plus
three scripts it had to read to judge the seams). Most of the $3.28 for the last run is the review gate: the meter
went from $1.16 before it to $2.16 after round 1.

## Signals (heuristics)

1. **Handoff efficiency.** Round 2 was a fresh `Agent`, not a `SendMessage` to round 1's reviewer (#1 → #2).
   This was intended: the gate's rule is a clean context per round, limited to the fix diff, and round 2 cost 47% of round 1.
2. **Clarification rounds.** 1 `ask_owner` with 6 questions in Context. The answer was "find the best option",
   so all 6 became worker decisions in `decisions.md`. The owner also asked once whether the run had permission.
   Zero clarification rounds after approval.
3. **Rework.** `.claude/skills/workflow-1/SKILL.md` was written once, edited 2 times during implementation
   (review-file shape, DECISIONS section) and 3 times in the round 1 fix. `wf1-pr-self-review.md` was edited 3 times in the fix.
   All of these edits are about fitting the existing scripts, not about content.
4. **Duplicated reading.** The main session read `scripts/ship.sh` and `scripts/check-owned-paths.sh` during
   implementation. The reviewer read them again, which was needed because the brief only said "check the fit".
5. **Mandatory steps.** `## Decisions I made`: present (PR body, `decisions.md`). Insights: no module
   `INSIGHTS.md` applies, because the run touched `.claude/` and `docs/` and there is no root `INSIGHTS.md`. The
   `ship.sh` trap was recorded in Jarvis memory (m18), not in the repository. The final answer did not say "no new insights".
   That is 1 partial miss. With no ledger history, no recurrence can be checked.
6. **Misses.** Context and plan did not read the bodies of `ship.sh` / `check-owned-paths.sh`. The
   integration contract (last `Verdict:` line, `# Review: … round n` count, `## Current run` copy range, `Owned paths:`
   lines) was found during implementation (2 items) and by the reviewer (3 Should). A plan that listed "the scripts
   Workflow 1 must fit" as a contract would have caught these before any code was written.

## Recommendations

| # | Target | Change | Signal |
|---|---|---|---|
| 1 | `docs/process/workflow-1.md` | Add a short *Contract with the scripts* section: `ship.sh` reads the last `Verdict:` of `<plan>.review.md`, counts `# Review: … round n`, and copies `DECISIONS.md` from `## Current run`; `check-owned-paths.sh` reads `**Owned paths:**`. Anyone changing a `wf1-*` agent sees it at once. | 3, 6 |
| 2 | `scripts/verify.sh` | Print the commit in the last line (`VERIFY OK scope=… full=… head=<sha>`), so any gate can prove which HEAD was verified without a separate `verified: <sha>` note. | 6 (review round 1, Should 2) |
| 3 | `scripts/ship.sh` | Take the verdict from the last `# Review: … round n` section, not from the last `Verdict:` line anywhere in the file. Copy only the `## Current run` section of `DECISIONS.md`, not everything after it. Both pipelines benefit. | 6, Consider findings of both rounds |
| 4 | `.claude/agents/wf1-planner.md` | Require the snapshot files listed under *Golden snapshots* to be added to the owning lane's `**Owned paths:**`. | review round 2, Consider |
| 5 | `docs/process/workflow-1.md` | Before the demo, run one small feature through `/workflow-1` and record its run as the first Workflow 1 row here; this run only built the pipeline. | comparison needs a real run |

**Insights curation:** the run touched no module with an `INSIGHTS.md` (`backend/`, `ui/`, `database/`), so
there is nothing to propose.
