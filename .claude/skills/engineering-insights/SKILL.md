---
name: engineering-insights
description: "MUST run before the final answer of any task that found a bug cause, a trap or code contradicting docs (investigations included). Appends a non-obvious engineering lesson to the INSIGHTS.md of the module you touched (Modules/Statistic/, resources/js/, database/ — the nearest folder that has an AGENTS.md + INSIGHTS.md pair). Reads the file first and extends an existing entry instead of duplicating it. Use at the end of a substantive task, or the moment something non-obvious surfaces mid-task."
when_to_use: "Finished a task that involved a real problem, fix, or discovery; hit a dead end worth recording; found surprising Laravel, ClickHouse, MySQL, Vue or tooling behavior; found that the code contradicts the docs; or the user says 'log this', 'capture what we learned', 'write an insight', 'запиши інсайт'. NOT for run performance (tokens, agent order, handoffs) — that is workflow-retro. NOT for decisions — those are ADRs/PDRs in docs/decisions/."
version: 1.0.0
---

# Engineering insights → `INSIGHTS.md`

Insights are short, dated, specific lessons. They are raw material for improving the system: at each retro a
person turns confirmed lessons into `AGENTS.md` rules, docs, skills, checks or code fixes. Each module keeps its own
file next to its `AGENTS.md`:

| Code you touched | File |
|---|---|
| `app/`, `Modules/Statistic/` (backend) | `Modules/Statistic/INSIGHTS.md` |
| `resources/js/` (frontend) | `resources/js/INSIGHTS.md` |
| `database/` (schemas, dictionaries, seed) | `database/INSIGHTS.md` |
| A new part (`backend/`, `frontend/`, `database/`) | the `INSIGHTS.md` next to that part's `AGENTS.md` |

A lesson about the boundary between two modules goes to the module where the next agent will trip over it. Do
not copy it into both.

## Before writing

**Read the target `INSIGHTS.md` in full, only now, at write time, to avoid duplicates.** `INSIGHTS.md` is not
working context: never read it at the start of a task. If the lesson is already there, extend that entry; never
add a second copy. Also check the module's `AGENTS.md`: if the rule is already there, write nothing.

## Editing rules

- **Never overwrite.** Insert with `Edit`; never `Write` the file, because that replaces every existing entry.
- **Anchor the edit on the section heading** and put the new entry directly under it, leaving the rest of the
  file byte-identical.
- **One entry per edit.**
- **Never reword, reformat or delete an entry you didn't just write.** To correct an old one, add a new dated
  entry that says which entry it supersedes.

## Where to file

Sections: **Codebase patterns** · **What doesn't work** · **Tool and library notes** · **Open questions**.
An open question is something a person must decide (a business rule, a contradiction between code and docs);
say who should answer it.

## What qualifies

Record only what would change a future session's behavior.

- **Format:** `### YYYY-MM-DD — short title`, then 2–6 lines naming the exact `file:line`, function, table or
  observed behavior, and the rule that follows from it.
- **Skip:** general best practice (that's in the skills), one-off context, anything obvious from reading the
  code, and anything already in `AGENTS.md` or `docs/`.
- **If nothing clears that bar, write nothing and say so.** An empty session is a valid outcome.

The level of specificity required: [examples.md](examples.md).

## What this skill must not do

- **Never turn an insight into an improvement yourself** (an `AGENTS.md` rule, a doc, a skill, a check, a code
  fix). That is a person's decision at the retro; `workflow-retro` only proposes it.
- **Never write secrets, credentials, customer data or transcript excerpts.**
- **Never let the file grow past ~300 lines.** If it is near the cap, write the entry and say in chat that the
  file needs curation at the next retro.
