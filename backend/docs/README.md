# backend docs

Documentation of the `backend/` part. It mirrors the shared [`docs/`](../../docs/README.md) folder: only the
folders this part needs exist. Cross-cutting documents (the API contract in words, product, specs, plans,
process, the overall architecture) stay in the shared folder; the module
[README](../README.md#documents-about-this-module) lists the ones about the backend.

| Document | Read when |
|---|---|
| [architecture/overview.md](architecture/overview.md) | You decide where backend code goes: the onion layers, what each folder of `src/` holds now and what is still target, the domain concepts (company, metric, report, actor), the actor resolver, the checks |

New backend knowledge goes by the rules of [docs/README.md → Where new knowledge goes](../../docs/README.md#where-new-knowledge-goes):
a rule for agents → [`../AGENTS.md`](../AGENTS.md); a raw lesson → [`../INSIGHTS.md`](../INSIGHTS.md); how the backend
is built → here; a change of the HTTP contract → [`../api/openapi.yaml`](../api/openapi.yaml) and
[api-contract.md](../../docs/architecture/api-contract.md).
