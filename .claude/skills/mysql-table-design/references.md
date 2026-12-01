# References (mysql-table-design)

MySQL 8.0 reference manual:
- Foreign key constraints (referential actions, index and type rules): https://dev.mysql.com/doc/refman/8.0/en/create-table-foreign-keys.html
- utf8mb4 character set: https://dev.mysql.com/doc/refman/8.0/en/charset-unicode-utf8mb4.html
- CHECK constraints: https://dev.mysql.com/doc/refman/8.0/en/create-table-check-constraints.html
- InnoDB storage engine: https://dev.mysql.com/doc/refman/8.0/en/innodb-storage-engine.html

Laravel 12:
- Migrations (tables, columns, indexes, foreign keys, modifying columns): https://laravel.com/docs/12.x/migrations

ClickHouse (dictionary side):
- CREATE DICTIONARY: https://clickhouse.com/docs/sql-reference/statements/create/dictionary
- LIFETIME / invalidate_query / update_field: https://clickhouse.com/docs/sql-reference/statements/create/dictionary/lifetime
- MySQL source: https://clickhouse.com/docs/sql-reference/statements/create/dictionary/sources/mysql
- FLAT layout: https://clickhouse.com/docs/sql-reference/statements/create/dictionary/layouts/flat

Repo: database/migrations/2026_10_27_00000*.php, database/seeders/ReferenceDataSeeder.php, database/clickhouse/01_dictionaries.sql,
config/database.php (dictionary lifetime), docs/architecture/target-architecture.md ("Database"),
docs/specs/abstract-project-spec.md (CMP-01..04, DEMO-AC-3, CON-06, NFR-01).

Statements taken from general MySQL knowledge and not re-fetched (verify on the manual if it matters): utf8mb4 default
collation `utf8mb4_0900_ai_ci`; CHECK enforced from 8.0.16; 64-char identifier limit.
