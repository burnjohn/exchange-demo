---
name: mermaid-diagram
description: Add Mermaid flowchart, sequence or ER diagrams to markdown docs for this project. Use the project vocabulary (SPA, Laravel API, ClickHouse, MySQL, onion layers, persona, company, account) and keep each diagram small.
when_to_use: Diagrams in docs, specs and ADRs, for example docs/architecture/target-architecture.md. Not for charts inside the product UI (use the frontend chart components) and not for data visualisation.
version: 1.1.0
---

# Mermaid diagrams

Write diagrams as fenced `mermaid` blocks in markdown. GitHub renders them, and they diff well. A diagram must show something the text cannot: a flow, a boundary or a relation. See `examples.md` for four ready templates that match `docs/architecture/target-architecture.md`.

## Pick the type

| Need | Type | Project use |
|---|---|---|
| Structure, layers, dependencies | `flowchart` | Onion layers, SPA to API to databases |
| Order of calls between parts | `sequenceDiagram` | Request flow, persona switch |
| Entities and relations | `erDiagram` | Company, supply account, demand account |

Other types (Gantt, class, state) are not used here.

## Project conventions

- Parts: `SPA` (Vue), `Laravel API`, `ClickHouse` (statistics), `MySQL` (reference data). The SPA talks only to the API. Only the API's infrastructure layer talks to the databases.
- Onion layers, outside to inside: Presentation, Infrastructure, Application, Domain. Dependencies point inward only.
- Access is decided on the server. Show the actor and persona (`exchange`, `buyer`, `seller`) resolved by `ActorResolver`, then `AccessPolicy` before the query is built.
- A company can have a supply account, a demand account, or both. Relations go by id, never by name.

## Syntax rules

- Use short ids and put the readable text in the label: `api[Laravel API]`.
- Quote labels that contain `/ ( ) : , ;` or other special characters: `a["GET /api/me"]`.
- Use `participant X as Label` in sequence diagrams, and `autonumber` when order matters.
- In ER diagrams use `||--o{` style relations with a quoted verb: `COMPANY ||--o{ SUPPLY_ACCOUNT : "has"`.
- Do not use the word `end` in lowercase as a node id or label in flowcharts.
- Keep a diagram to about 12 nodes or 8 participants. Split it if it grows.
- Add one sentence before the diagram saying what it shows.

## Validate

GitHub and most markdown previews render the block, so a quick preview is the first check. If the mermaid CLI is already installed (`mmdc`), check a block with:

```
mmdc -i diagram.mmd -o /tmp/diagram.svg
```

If `mmdc` is not available, paste the block into https://mermaid.live. Do not install tools automatically. Official docs: see `references.md`.
