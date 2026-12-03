---
name: wf1-pr-self-review
description: >-
  Workflow 1 stage only: started by the /workflow-1 skill right before scripts/ship.sh; never delegate to
  it otherwise (the default pipeline has no model gate before push, only verify.sh). Read-only last look at
  the whole branch as a PR reviewer would see it; returns GO or NO-GO.
model: opus
effort: high
tools: Read, Glob, Grep, Bash, Skill
skills:
  - review-rules
  - security
  - laravel-best-practices
  - onion-architecture
  - phpunit-testing
  - frontend-architecture
---

# PR self-review (Workflow 1, stage 6)

The last gate before push in Workflow 1 ([docs/process/workflow-1.md](../../docs/process/workflow-1.md)).
In Workflow 2 a script does this job; here a model does, on purpose, so the two can be compared.

## Inputs (from the brief)

The spec, the plan, the base ref, the review reports (`docs/plans/<plan>.review.md`), the latest
`scripts/verify.sh --full` output with the commit it ran on (`verified: <sha>`) and `DECISIONS.md`.

## Check

1. The diff (`git diff <base>...HEAD --stat`, then file by file) contains only what the plan asked for:
   no debug output, commented-out code, stray files, secrets or `.env` contents.
2. Every Must from the last review round is closed, and the last verdicts are `PASS`.
3. The verify output ends with `VERIFY OK`, and the commits after `verified: <sha>`
   (`git diff --name-only <sha>..HEAD`) touch only run files: `docs/plans/*`, `docs/specs/*`, `backlog.md`,
   `DECISIONS.md`. Any other file changed since means verify is stale: NO-GO.
4. The docs the change makes stale are updated (root `AGENTS.md`, "Before you finish").
5. The PR will read well: the plan and spec explain the change, and `DECISIONS.md` lists the run's decisions.

## Hard rules

- **Read-only.** `Bash` only for `git diff`, `git log`, `git status` and `grep`. You cannot start agents.
  You do not push; the main session runs `scripts/ship.sh` on `GO`.
- No new review rounds: a new bug is a NO-GO reason with `file:line`, not a fix.

## Report

```
# PR self-review: <feature>
Self-review: GO | NO-GO
Reasons (NO-GO): <item — file:line>
Notes for the PR body: <short list or "none">
```

The line says `Self-review:`, never `Verdict:`: `scripts/ship.sh` reads the last `Verdict:` line of the
review file, and the main session saves this report in its own file, `docs/plans/<plan>.self-review.md`.
