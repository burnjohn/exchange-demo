---
spec: ../specs/YYYY-MM-DD-<slug>.md
status: draft            # draft → approved; the plan is deleted after merge
date: YYYY-MM-DD
mode: quick | small | big
base: <commit>           # run-plan writes the commit execution starts from; owned paths are checked against it
---

# Plan: <feature>

## Overview
<2–3 sentences, taken from the spec.>

## Lanes

<!-- One lane = one part of the code that one implementer runs in one go (5–8 tasks per agent).
     L0 holds the contracts and runs first, alone. Other lanes run in parallel only when their owned paths
     do not overlap and they meet only through L0's contracts. scripts/brief.sh cuts a lane block from
     "### L<n>" to the next "### ". -->

### L0 — contract
- **Runs:** first, alone, committed before other lanes
- **Owned paths:** `path/one`, `path/two/**`
- **Skills:** <at most two, from the table in AGENTS.md>
- **Gotchas:** <from the module AGENTS.md or INSIGHTS.md, or "none">
- **Tasks:**
  - T1 <what> — AC-1 — test: `tests/Feature/…::test_…` — check: `<narrow command>`

### L1 — backend
- **Runs:** after L0, parallel with L2
- **Owned paths:** …
- **Skills:** …
- **Gotchas:** …
- **Tasks:**
  - T2 …

### L2 — frontend
- **Runs:** after L0, parallel with L1
- **Owned paths:** …
- **Skills:** …
- **Gotchas:** …
- **Tasks:**
  - T3 …

## Contracts
| Contract | File | Lane |
|---|---|---|
| <API shape / schema / type> | `path/to/file` | L0 |

## Dependency graph
```mermaid
flowchart LR
    L0 --> L1
    L0 --> L2
```

## AC coverage
| AC | Task | Test |
|---|---|---|
| AC-1 | T1 | `tests/Feature/…::test_…` |

## Golden snapshots
<Which snapshots may change, copied from the spec's Numbers section. Default: none.>

## Risks
- <risk> → <mitigation>
