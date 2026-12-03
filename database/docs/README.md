# database docs

Documentation of the `database/` part. It mirrors the shared [`docs/`](../../docs/README.md) folder: only the
folders this part needs exist. Cross-cutting documents (product, specs, plans, process, the overall architecture)
stay in the shared folder; the module [README](../README.md#documents-about-this-module) lists the ones about the
database.

| Document | Read when |
|---|---|
| [architecture/overview.md](architecture/overview.md) | You need to know what lives in `database/`, how the backend loads it, the principles (two stores, ids not names, views on the raw table, the seed as product) and the target-vs-now differences |
| [architecture/data-model.md](architecture/data-model.md) | You need to know what is stored where: every MySQL table, the ClickHouse raw table, materialized views and dictionaries, and how a statistics row reaches a company |

New database knowledge goes by the rules of [docs/README.md → Where new knowledge goes](../../docs/README.md#where-new-knowledge-goes):
a rule for agents → [`../AGENTS.md`](../AGENTS.md); a raw lesson → [`../INSIGHTS.md`](../INSIGHTS.md); a description of
the schema → here.
