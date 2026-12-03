# References (clickhouse-best-practices)

Official ClickHouse agent skills (aligned with; rule names cited in SKILL.md):
- Blog: https://clickhouse.com/blog/introducing-clickhouse-agent-skills
- Repo (Apache License 2.0), pinned at commit `0d6915c5bfff79282e40e424394e9691cafd488d`: https://github.com/ClickHouse/agent-skills (skills/clickhouse-best-practices, 36 rules; also
  clickhouse-architecture-advisor)
- Raw README: https://raw.githubusercontent.com/ClickHouse/agent-skills/0d6915c5bfff79282e40e424394e9691cafd488d/README.md
- Raw SKILL.md: https://raw.githubusercontent.com/ClickHouse/agent-skills/0d6915c5bfff79282e40e424394e9691cafd488d/skills/clickhouse-best-practices/SKILL.md
- Rule adapted in section 11: https://raw.githubusercontent.com/ClickHouse/agent-skills/0d6915c5bfff79282e40e424394e9691cafd488d/skills/clickhouse-best-practices/rules/agent-query-safety.md
- Attribution: section 11 paraphrases `agent-query-safety.md` from ClickHouse/agent-skills (Apache License 2.0),
  modified: shortened, reworded, tied to this repo's tables, setting names re-checked against ClickHouse 24.8.
  Other rule names cited in this skill are references only. See [../THIRD_PARTY.md](../THIRD_PARTY.md).

ClickHouse documentation:
- Query complexity restrictions: https://clickhouse.com/docs/operations/settings/query-complexity
- Settings profiles and constraints: https://clickhouse.com/docs/operations/settings/settings-profiles , https://clickhouse.com/docs/operations/settings/constraints-on-settings
- Quotas: https://clickhouse.com/docs/operations/quotas
- Cascading materialized views: https://clickhouse.com/docs/guides/developer/cascading-materialized-views
- AggregatingMergeTree: https://clickhouse.com/docs/engines/table-engines/mergetree-family/aggregatingmergetree
- SummingMergeTree: https://clickhouse.com/docs/engines/table-engines/mergetree-family/summingmergetree
- CREATE DICTIONARY: https://clickhouse.com/docs/sql-reference/statements/create/dictionary
- Dictionary LIFETIME (invalidate_query, update_field, update_lag): https://clickhouse.com/docs/sql-reference/statements/create/dictionary/lifetime
- Dictionary source MySQL: https://clickhouse.com/docs/sql-reference/statements/create/dictionary/sources/mysql
- Dictionary layout FLAT: https://clickhouse.com/docs/sql-reference/statements/create/dictionary/layouts/flat
- Query parameters (`{name:Type}`, `param_`): https://clickhouse.com/docs/interfaces/http and https://clickhouse.com/docs/sql-reference/syntax
- Native parameters in the PHP client: https://smi2.github.io/phpClickHouse/native-params

Setting names in section 11 were checked in the ClickHouse 24.8 `Settings.h`; default values and exact semantics follow the pinned rule and the query-complexity page.

Not verified directly (stated from the repo, not docs): the README claim that a cascaded MV did not fire; re-test with
the "Cascade probe" in examples.md.

Repo sources: README.md ("Differences from the main project"), database/clickhouse/01_dictionaries.sql,
database/clickhouse/02_platform_statistics.sql, backend/src/Infrastructure/ClickHouse/Models/*.php, backend/src/Infrastructure/ClickHouse/PlatformStatisticRepository.php
(`getQuery`), database/docs/architecture/overview.md and data-model.md, docs/specs/abstract-project-spec.md (CMP-01, RPT-02, CON-03, NFR-01/02).
