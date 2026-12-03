---
name: review-rules
description: "What the reviewer checks in this repo and how it reports: AC traceability (plan verification), the project's hard rules (numbers, margin, SQL allow-list, five models, baseline, target architecture), finding severities Must / Should / Consider and the report format. Preloaded by the reviewer agent; also useful for a person reviewing a PR here."
user-invocable: false
---

# Review rules

One review replaces three: **did we build what the spec asked** (plan verification), **is the code
safe and correct** (code review), **does it sit where the architecture says** (architecture review).
Style, formatting and types are not reviewed: `scripts/verify.sh` already checked them.

## 1. Acceptance criteria

For every AC of the spec: `done` / `partial` / `missing`, with evidence: a test name or `file:line`, or for
a screen AC a `pass` row of `docs/plans/<plan>.ui-check.md`. A claim without evidence is `missing`. Read the
test, not only its name: a test that would pass without the feature proves nothing. An AC without a test or
a UI check row is at least a Should. Do not ask for end-to-end tests: the project has none by design.

## 2. Hard rules (each break is a Must)

| Rule | How to check |
|---|---|
| **Numbers are the contract** | `git diff --stat <base> -- tests/Golden/snapshots/` lists only snapshots the spec's *Numbers* section allows |
| **Margin stays inside** | No exchange-only metric (profit, margin, share, netProfit, the other side's spend) in a buyer or seller response or export; scope comes from the actor, never from a request filter |
| **No client strings in SQL** | Request input never reaches a raw expression; new columns and filters are on an allow-list |
| **One formula per metric** | A metric change is in all five `PlatformStatistics*` models (or in the registry once it exists) |
| **Ids, not names** | New relations to companies use ids |
| **Baselines only shrink** | `phpstan-baseline.neon` did not grow |
| **Scope** | `scripts/check-owned-paths.sh <plan>` passes; nothing the plan did not ask for |
| **Target architecture** | New code is in its target layer; legacy code was moved or replaced, not copied |

## 3. Code and architecture (judgment)

Error handling that hides failures (a silent catch, a null instead of an error), wrong edge cases from the
spec, concurrency and partial state, contracts that differ from their files, layer direction (domain must
not use Laravel, Eloquent, SQL or HTTP), and the risky items in `DECISIONS.md` and the decisions blocks:
a default, a rounding or a limit that changes behavior the spec did not decide.

**Prove each finding:** name the input or state and the wrong result. A finding you cannot make concrete is
not a finding. Do not ask for "more" in later rounds; models hyperfocus on one problem per pass.

## Severities

| Severity | Meaning | What happens |
|---|---|---|
| **Must** | A hard-rule break, an AC `missing`, a bug with a concrete failing input | Blocks the PR |
| **Should** | A real problem that does not break a rule: an AC `partial`, a missing edge-case test | Fixed in round 1 only, then becomes Consider |
| **Consider** | An improvement | Listed in the PR, not fixed by the run |

## Report format

```
# Review: <feature>, round <n>

| AC | Status | Evidence |
|---|---|---|
| AC-1 | done | tests/Feature/X.php::test_y |

| # | Severity | Finding | Where | Failing input → wrong result |
|---|---|---|---|---|
| 1 | Must | … | file:line | … |

Insight candidates: <non-obvious things worth recording, or "none">
Verdict: PASS | FIX NEEDED | ROUNDS EXHAUSTED
```

`PASS` when every AC is `done` and there is no Must (and, in round 1, no Should).
