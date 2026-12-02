---
id: SPEC-YYYY-MM-DD-<slug>
status: draft            # draft → approved → done
date: YYYY-MM-DD
requirements: []         # ids from abstract-project-spec.md this spec adds to or changes (RPT-01, ACC-02…)
supersedes: none
---

# Spec: <feature>

## Problem and why
<The problem and why it is worth solving now. A few lines.>

## Goals and non-goals
- Goal: <…>
- Non-goal: <an explicit boundary>

## User stories
- As <exchange | buyer | seller | developer>, I want <capability>, so that <outcome>.

## Acceptance criteria (EARS)
- **AC-1.** WHEN <trigger>, the system SHALL <response>. _(observable: <test, command or result>)_
- **AC-2.** IF <unwanted condition>, THEN the system SHALL <response>. _(observable: …)_

## Numbers
<Which metric formulas, aggregations or default filters change, and which golden snapshots change with
them. "None" is a valid answer and the default: numbers are the contract.>

## Edge cases
- <input, state or failure> → AC-N, or "accepted: no handling"

## Access
<What exchange, buyer and seller see. Exchange-only metrics never reach buyer or seller.>

## Contracts
<Shapes of the data and API surface that cross a boundary: fields, direction, optionality. No code.>

## Open questions
- [NEEDS CLARIFICATION: <question>, owner: <who decides>]
