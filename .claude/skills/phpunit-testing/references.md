# Sources — phpunit-testing

Checked while writing this skill:

- PHPUnit 11.5 attributes (`Test`, `DataProvider`, `Group`, `TestDox`, `CoversClass`, `TestWith`, `Depends`): https://docs.phpunit.de/en/11.5/attributes.html
- PHPUnit 11.5 configuration (`failOnWarning`, `failOnRisky`, `failOnEmptyTestSuite`, `beStrictAboutTestsThatDoNotTestAnything`; `failOnAllIssues`): https://docs.phpunit.de/en/11.5/configuration.html
- Laravel 12 database testing (`RefreshDatabase` runs tests in a transaction; `DatabaseTruncation` / `DatabaseMigrations` fully reset and are slower; factories; `expectsDatabaseQueryCount`): https://laravel.com/docs/12.x/database-testing
- Laravel 12 HTTP tests (`postJson`, `assertOk`, `assertJsonPath`): https://laravel.com/docs/12.x/http-tests
- Laravel 12 testing overview, `artisan test`: https://laravel.com/docs/12.x/testing
- Model factories and states: https://laravel.com/docs/12.x/eloquent-factories
- OpenAPI specification (contract tests): https://spec.openapis.org/oas/latest.html

Repo documents this skill relies on: `docs/specs/abstract-project-spec.md` (RPT, ACC, EXP, NFR-01, NFR-04,
DEMO-AC-1/2), `docs/architecture/target-architecture.md` (tests: unit / feature / contract),
`tests/Concerns/InteractsWithClickHouse.php`, `phpunit.xml`, `Makefile`, `.gitlab-ci.yml`.

Not verified against a live page in this session (stated from general knowledge, kept minimal): the exact
"no tests executed" output wording and PHPUnit's exit code for it; the `$this->travelTo()` helper name.
Behaviour of `DatabaseTruncation` with a non-default connection was not checked; the trait is used as-is in
the repo's tests.

## Third-party material (paraphrased)

Section 11 (review checklist) paraphrases and adapts ideas from the Laravel Boost testing skill (MIT,
Copyright (c) Taylor Otwell), `laravel/boost` at commit `7d886a5f256dae52cdbf24eaef58e1b42b1387ab`: the rule files
`testing-best-practices/rules/review.blade.php` and `rules/endpoint-tests.blade.php`. Reworded and modified for this
repo (404 for cross-company records, requirement IDs, hand-computed expectations). Its `LazilyRefreshDatabase` and
"feature test first" advice is deliberately not adopted. See [../THIRD_PARTY.md](../THIRD_PARTY.md).

- https://raw.githubusercontent.com/laravel/boost/7d886a5f256dae52cdbf24eaef58e1b42b1387ab/.ai/laravel/skill/testing-best-practices/rules/review.blade.php
- https://raw.githubusercontent.com/laravel/boost/7d886a5f256dae52cdbf24eaef58e1b42b1387ab/.ai/laravel/skill/testing-best-practices/rules/endpoint-tests.blade.php
