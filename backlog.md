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

## docs/plans/2026-12-02-pie-chart-other-slice.md
### L1 frontend
- [x] T1 Vitest + npm test — AC-6 — check: docker compose exec -T node npm test — VERIFY OK scope=frontend full=0
- [x] T2 shareChart helper + tests — AC-1..AC-4 — check: docker compose exec -T node npx vitest run resources/js/lib/finance — VERIFY OK scope=frontend full=0
- [x] T3 both views use the helper — AC-5 — check: scripts/verify.sh --scope frontend — VERIFY OK scope=frontend full=0
- [x] T4 verify.sh runs frontend tests; AGENTS.md commands — AC-6 — check: scripts/verify.sh --scope frontend — VERIFY OK scope=frontend full=0

## Follow-ups
- [ ] `.claude/skills/vue2-best-practices/SKILL.md:206` still describes the pie "other" bug fixed in 98a94cb; update the row at the next skill cleanup (a person edits skills)
- [ ] `lineChartData` sorts `tableItems` in place in both report views (resources/js/INSIGHTS.md); fix with a copy when the views are next touched
