# Backlog

The task queue of the current run and its memory across compaction and agent hand-offs. The main session
owns it; an implementer edits only its own lane section (ticks tasks, writes its hand-off). Any follow-up
found during the run goes here at once. Rules: [docs/process/workflow.md](docs/process/workflow.md).

Format:

```
## <plan path>
### L1 backend
- [ ] T2 <title> — AC-2 — check: <narrow command>
- [x] T1 <title> — VERIFY OK scope=backend (2026-12-02)
- Hand-off 2026-12-02: done T1; next T2; state: …; blocked: no; watch out: …
```

## Open

## Follow-ups
