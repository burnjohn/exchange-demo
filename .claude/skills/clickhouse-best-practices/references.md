# References (clickhouse-best-practices)

Official ClickHouse agent skills (aligned with; rule names cited in SKILL.md):
- Blog: https://clickhouse.com/blog/introducing-clickhouse-agent-skills
- Repo (Apache 2.0): https://github.com/ClickHouse/agent-skills (skills/clickhouse-best-practices, 36 rules; also
  clickhouse-architecture-advisor)
- Raw README: https://raw.githubusercontent.com/clickhouse/agent-skills/main/README.md
- Raw SKILL.md: https://raw.githubusercontent.com/ClickHouse/agent-skills/main/skills/clickhouse-best-practices/SKILL.md

ClickHouse documentation:
- Cascading materialized views: https://clickhouse.com/docs/guides/developer/cascading-materialized-views
- AggregatingMergeTree: https://clickhouse.com/docs/engines/table-engines/mergetree-family/aggregatingmergetree
- SummingMergeTree: https://clickhouse.com/docs/engines/table-engines/mergetree-family/summingmergetree
- CREATE DICTIONARY: https://clickhouse.com/docs/sql-reference/statements/create/dictionary
- Dictionary LIFETIME (invalidate_query, update_field, update_lag): https://clickhouse.com/docs/sql-reference/statements/create/dictionary/lifetime
- Dictionary source MySQL: https://clickhouse.com/docs/sql-reference/statements/create/dictionary/sources/mysql
- Dictionary layout FLAT: https://clickhouse.com/docs/sql-reference/statements/create/dictionary/layouts/flat
- Query parameters (`{name:Type}`, `param_`): https://clickhouse.com/docs/interfaces/http and https://clickhouse.com/docs/sql-reference/syntax
- Native parameters in the PHP client: https://smi2.github.io/phpClickHouse/native-params

Not verified directly (stated from the repo, not docs): the README claim that a cascaded MV did not fire; re-test with
the "Cascade probe" in examples.md.

Repo sources: README.md ("Differences from the main project"), database/clickhouse/01_dictionaries.sql,
database/clickhouse/02_platform_statistics.sql, Modules/Statistic/Models/*.php, Modules/Statistic/Repositories/PlatformStatisticRepository.php
(`getQuery`), docs/architecture/target-architecture.md ("Database"), docs/specs/abstract-project-spec.md (CMP-01, RPT-02, CON-03, NFR-01/02).
