---
name: run-plan
description: "Stages 3–5 of docs/process/workflow.md for the MAIN session: executes an approved plan under /goal — hands lanes to implementer agents with a brief from scripts/brief.sh, runs independent lanes in parallel worktrees, recreates an implementer when it hands off (context running out, 5–8 tasks done, blocked), integrates, runs the full check itself, runs the reviewer gate (max 3 rounds) and ships with scripts/ship.sh. Use when the user says 'run the plan', 'виконуй план', /run-plan, or after a plan is approved."
---

# Run a plan (main session = orchestrator)

You own the run. Subagents do one lane or one review and return a short report. Memory lives in files:
`backlog.md`, `DECISIONS.md`, the spec and the plan. You never hand anyone the conversation.

## Start

1. Check the plan has `status: approved`. Commit the spec and the plan, then write that commit into the plan's
   frontmatter as `base: <sha>`: owned paths and the reviewer's diff are measured from it.
2. Set the goal. The `/goal` evaluator sees only the conversation, so the condition asks for shown output,
   and the prompt carries a budget, because the Stop hook cannot tell an exhausted limit from unfinished
   work:

   ```text
   /goal backlog.md has no open tasks for <plan> (contents shown);
   scripts/verify.sh --full --plan <plan> ended with VERIFY OK (output shown);
   docs/plans/<plan>.ui-check.md ends with "Verdict: pass", or says why no UI check was needed (shown);
   the review report has no Must finding, OR 3 review rounds are used up;
   scripts/ship.sh ended with SHIP OK (output shown).
   Budget: at most <N> lane-agents or <X> hours, then stop and write a report.
   ```

3. Quick mode: do it yourself, run `scripts/verify.sh --scope <scope>`, done. Small mode: work through
   `backlog.md` yourself, then go to *UI check*. Big mode: continue below.

## Lanes

- **L0 first, alone.** Run it (yourself or one `implementer`), commit it. Nothing else starts before the
  contract exists.
- **Then the other lanes, in order, in this checkout.** Do not use `isolation: worktree` here: the compose
  project name is fixed and the containers mount the main checkout, so `verify.sh` in a worktree would test
  other code. Commit after each lane.
- **Brief = paths and the lane block, not history.** Generate it:
  `scripts/brief.sh <plan> <lane-id>`; it prints the lane's block from the plan and its open tasks from
  `backlog.md`. Add the spec path. Nothing else.
- **Fresh agent, not a resumed one.** Every hand-off gets a new `implementer`: a resumed agent brings its
  whole full context back.

## Hand-off and recreation

An `implementer` stops and hands off when any of these is true: it finished 5–8 tasks, its context was
compacted or is near ~500k tokens, a task stayed red after 5 attempts, or it is blocked (a contract does not
fit, a file outside its owned paths is needed). It writes the hand-off into its lane section in
`backlog.md` and returns.

On a hand-off you:
1. Read its report and the hand-off note. Copy its `## Decisions I made` into `DECISIONS.md` and record its
   insight candidates with `engineering-insights` if they qualify.
2. If it is blocked, decide: change the contract yourself (then tell every lane), move the task, or ask the
   person. Record the decision in `DECISIONS.md`.
3. Otherwise start a **new** `implementer` for the same lane with a fresh brief. Open tasks and the hand-off
   note are in `backlog.md`.

## Integration

Merge the lanes, remove mocks, then run the long checks **yourself**, not in a subagent (your cache lives
an hour, a subagent's five minutes): `scripts/verify.sh --full --plan <plan>`. A red result goes back to the
owning lane as a task, with the output, or you fix a seam yourself.

## UI check

When the change touches anything a person sees, run the `ui-check` skill **yourself** (the subagents have no
browser): `make up`, then walk the spec's screen scenarios in the app through the Playwright MCP and write
`docs/plans/<plan>.ui-check.md`. A `fail` row becomes a task for the owning lane; after the fix, rerun only
that scenario. Never write end-to-end test files instead: this project has none.

## Review (the gate, once per branch)

Start one `reviewer` with: the round (`Round 1/3`), the spec, the plan, the contracts, the base ref, the
output of `verify.sh --full`, the UI check report, and `DECISIONS.md`. Append each round's report to
`docs/plans/<plan>.review.md` (the file keeps all rounds; the last verdict counts). **You count the rounds:
never start a fourth reviewer for the same branch.**

- **Must** findings become backlog tasks for the owning lane. The reviewer fixes nothing.
- **Should** findings are fixed in round 1 only; after that they become **Consider**.
- **Consider** findings are not fixed; they go into the PR as a list.
- Rounds 2 and 3 get only the fix diff and the earlier findings. **At most 3 rounds.** If round 3 ends with
  `ROUNDS EXHAUSTED`, stop: no more fixes, no ship. Hand the report to the person; they decide whether to
  fix by hand, ship a draft PR (`scripts/ship.sh --plan <plan> --draft`) or drop the change.

## Ship

`scripts/ship.sh --plan <plan>`. It verifies, pushes, opens the PR from the files and watches CI when the
repository has a CI workflow; its last line is `SHIP OK`. Never merge. If CI is red while `verify.sh` was green, fix the script, not the feature.

## End

Report: lanes and how many agents each took, review rounds, the PR link, open decisions for the person.
Delete the plan's tasks from `backlog.md`. Offer `/workflow-retro`; do not run it unasked.
