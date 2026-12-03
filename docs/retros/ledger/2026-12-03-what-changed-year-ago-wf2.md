# Retro: What changed vs the same period last year — Workflow 2 (PR #11)

- **Run:** spec `docs/specs/2026-12-03-what-changed-year-ago.md` → `/write-plan` → `/run-plan`, branch
  `cmp/year-ago-wf2`, base `cmp-base-year-ago` (3d2fd19). Comparison run against Workflow 1 on the same feature
  (`docs/specs/2026-12-03-workflow-comparison.md`).
- **Mode:** base (no `--deep`). Plan mode: Big (L0 contract → L1 backend ∥ L2 frontend; L3 added mid-run).
- **Outcome:** PR https://github.com/burnjohn/exchange-demo/pull/11, `SHIP OK`, `VERIFY OK scope=all full=1`;
  review PASS in round 2 of 3.

## Run cost (`scripts/run-cost.sh b44dd509-787c-4fff-ad3e-85a066af6842`)

From 2026-12-03T14:19:23Z to 16:23:04Z (124 min, first to last transcript line).

| Who | Model | Agents | Responses | Input | Cache write 1h | Cache read | Output | $ |
|---|---|---|---|---|---|---|---|---|
| main session | claude-opus-5-5 | — | 99 | 228 | 177,903 | 14,476,819 | 55,657 | 5.43 |
| implementer | claude-sonnet-5-5 | 4 | 124 | 250 | 406,758 | 10,701,255 | 86,326 | 3.56 |
| reviewer | claude-opus-5-5 | 2 | 31 | 62 | 159,033 | 2,321,237 | 24,350 | 2.22 |
| **Total** | | 6 | 254 | 540 | 743,694 | 27,499,311 | 166,333 | 11.22 |

`RUN COST tokens=28409878 usd=11.22 agents=6`. Cache write 5m: 0 for everyone.

## Timeline (dispatch `usage` blocks)

| # | Agent | Kind | Purpose | Tokens | Tools | Duration | Outcome |
|---|---|---|---|---|---|---|---|
| — | main | — | `/write-plan`: read spec and code, 2 product questions, plan + backlog | — | — | — | plan approved |
| 1 | implementer | Agent | L0 contract (T1–T2) | 81,174 | 16 | 3.4 min | done; flagged red base, generator trap |
| 2 | implementer | Agent | L1 backend (T3–T6), parallel with 3 | 94,804 | 22 | 4.4 min | done, `VERIFY OK scope=backend` |
| 3 | implementer | Agent | L2 frontend (T7–T11, T13; T12 half) | 164,587 | 57 | 12.4 min | done; `verify --scope ui` red (base) |
| — | main | — | base check on 3d2fd19: 4 story + 114 screenshot failures; question to person | — | — | — | person: fix in a separate commit |
| 4 | implementer | Agent | L3 ui-tests repair (T14–T15) | 91,679 | 40 | 22.5 min | blocked on `entrypoint.sh` (not owned) |
| — | main | — | `--maxWorkers=1`, Vite `allowedHosts`, e2e label, owned-paths one line | — | — | — | `VERIFY OK scope=all full=1` |
| 5 | reviewer | Agent | round 1/3 | 125,449 | 25 | 3.3 min | FIX NEEDED (0 Must, 3 Should, 4 Consider) |
| 6 | reviewer | Agent | round 2/3 (fix diff only) | 43,751 | 6 | 0.6 min | PASS |
| — | main | — | `ship.sh` (failed once: review file format), insights, backlog | — | — | — | `SHIP OK` |

Subagent `usage` sum: 601,444 tokens (excludes cache reads counted by `run-cost.sh`).

## Per phase

| Phase | Agents | $ | Share of $ |
|---|---|---|---|
| Orchestration + plan (main) | — | 5.43 | **48 %** |
| Implementation (L0–L3) | 4 | 3.56 | 32 % |
| Review gate (2 rounds) | 2 | 2.22 | 20 % |

**Flag:** the main session is 48 % of the cost and implementation 32 %, both above 30 %. The main session
spend is almost all cache reads (14.5M over 99 responses): four `verify.sh --full` runs and their follow-ups,
the base check, the L3 seam fixes and two `ship.sh` attempts all happened in the orchestrator's context.

## Signals (heuristics)

1. **Handoff efficiency.** No avoidable fresh dispatch: the 4 implementers are 4 different lanes, and the
   round-2 reviewer is fresh by design (run-plan: a reviewer per round). The L3 implementer handed off blocked on a
   one-line file outside its paths; the orchestrator fixed it instead of a 5th agent (cheaper; within budget 6).
2. **Clarification rounds.** Plan: 1 `AskUserQuestion` (2 questions: AC-7 window, golden echo). Run: 1 (red
   base). Implementers: 0.
3. **Rework.** `scripts/verify.sh --full` ran 5 times (4 standalone + inside `ship.sh` ×2, one of which stopped
   before verify): red on stories, then e2e, then owned paths, then green. `review.md` was written 3 times
   (round 1, round 2, reformat for `ship.sh`). The plan was edited 5 times after approval (base, owned paths ×3, T13, L3).
4. **Duplicated information.** L0 and L2 both diagnosed the same 3 story failures; L2 and L3 both investigated the
   cabinet 10 px drift (L3 explained it: Export button added in 410915d).
5. **Mandatory steps.** All 4 implementers ended with `## Decisions I made` and insight candidates; the
   orchestrator recorded 6 insights (`ui/INSIGHTS.md` 4, `backend/INSIGHTS.md` 2) and the decisions in
   `DECISIONS.md`. Misses: 0.
6. **Misses.**
   - The red base (story plays, stale baselines, e2e 403) was visible before L0 but found only after L2: one
     extra person question mid-run, a 4th lane and 3 extra full verifies.
   - The plan wrapped `**Owned paths:**` across lines; `check-owned-paths.sh` reads one line, so a full verify
     failed on 33 declared files.
   - L0's hand-written fixtures in a generated folder (`generate.mjs` wipes `fixtures/*.json`) → T13 added.
   - The review report was not in `ship.sh`'s format (`# Review: … round n`, `Verdict:`) → one failed ship.

## Recommendations

| # | Target | Change | Signal |
|---|---|---|---|
| 1 | `.claude/skills/run-plan/SKILL.md` | In *Start*, before L0: run `scripts/verify.sh --full` (or at least `--scope ui` + e2e) on the base commit and stop with a question if it is red. A red base found after the lanes cost a mid-run question, a 4th lane and 3 extra full verifies here. | 6 (red base), 3 |
| 2 | `.claude/skills/run-plan/SKILL.md` | In *Review*, state the report format `ship.sh` parses: one `# Review: <title>, round n` heading and one `Verdict: PASS \| FIX NEEDED \| ROUNDS EXHAUSTED` line per round. **RECURRING (2nd run)** of the T-24 rec 1 (script contract). | 6 (failed ship), 3 |
| 3 | `scripts/ship.sh` | Copy only the `## Current run` section of `DECISIONS.md` into the PR body (PR #11 also carries the previous run's decisions). **RECURRING (2nd run)** of T-24 rec 3. | 6 |
| 4 | `scripts/check-owned-paths.sh` | Read the continuation lines of an `**Owned paths:**` bullet (or fail when the bullet ends in a comma), so a wrapped list does not silently drop paths. | 6 (33 false "outside owned paths") |
| 5 | `.claude/skills/write-plan/SKILL.md` | When a lane writes under `ui/src/mocks/fixtures/`, the task must go through `generate.mjs` (the generator wipes the folder); name the generator in the lane's owned paths. | 6 (T13) |

**Insights curation** (person decides, nothing applied):

- **convert** `ui/INSIGHTS.md` "Vite 5.4.12+ answers 403 to the `web` host…" → a line in `ui/AGENTS.md` *Gotchas*
  (Target: `ui/AGENTS.md`).
- **convert** `ui/INSIGHTS.md` "The story runner at 2 workers fails different stories each run…" → a sentence in
  `ui/AGENTS.md` *Storybook checks* ("rerun: if the failing set moves, it is the runner") (Target: `ui/AGENTS.md`).
- **convert** `backend/INSIGHTS.md` "Pint rewrites `test_AC_2_…`" → fix the `test_RPT_03_…` example in
  `.claude/skills/phpunit-testing/SKILL.md` (Target: that file).
- **keep** the two "What changed" codebase-pattern entries (coverage from the first deal day; `previousPeriod` is
  the compared window): they guard the Consider 4/5 follow-ups.
- Sizes: `ui/INSIGHTS.md` 110 lines, `backend/INSIGHTS.md` 107 lines; both under the ~300 cap.
