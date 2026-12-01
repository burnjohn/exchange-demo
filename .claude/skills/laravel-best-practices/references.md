# Sources — laravel-best-practices

Checked while writing this skill (Laravel 12.x docs; the site shows 13.x as current, so re-check before relying
on a detail that changed):

- Validation, FormRequest, `validated()`, `safe()`, `Rule::enum`: https://laravel.com/docs/12.x/validation
- API Resources: https://laravel.com/docs/12.x/eloquent-resources
- Eloquent (`chunk`, `chunkById`, `lazy`, `cursor`, `$fillable`, `preventLazyLoading`): https://laravel.com/docs/12.x/eloquent
- Configuration (`env()` only in config files, `config:cache`, typed `Config::string()`): https://laravel.com/docs/12.x/configuration
- Service container and providers: https://laravel.com/docs/12.x/container , https://laravel.com/docs/12.x/providers
- Artisan commands: https://laravel.com/docs/12.x/artisan
- Pint: https://laravel.com/docs/12.x/pint
- PHP strict types (per-file, applies to calls made from that file): https://www.php.net/manual/en/language.types.declarations.php#language.types.declarations.strict
- PHP readonly properties and classes: https://www.php.net/manual/en/language.oop5.properties.php#language.oop5.properties.readonly-properties , https://www.php.net/manual/en/language.oop5.basic.php#language.oop5.basic.class.readonly
- PHP 8.4 release notes (property hooks, asymmetric visibility): https://www.php.net/releases/8.4/en.php
- Larastan (baseline: `vendor/bin/phpstan analyse --generate-baseline`): https://github.com/larastan/larastan
- PHPStan baseline: https://phpstan.org/user-guide/baseline

Repo documents this skill relies on: `docs/architecture/target-architecture.md`,
`docs/specs/abstract-project-spec.md` (RPT-01, ACC-01..06, EXP-01, NFR-02), `phpstan.neon`, `phpstan-baseline.neon`.

Not verified against a live page in this session (left as general knowledge, kept minimal): the exact Pint rule
name `declare_strict_types` (a PHP-CS-Fixer rule that Pint exposes) and the readonly class / property hook syntax
details. Confirm with `vendor/bin/pint --test` after enabling.

## Third-party material (paraphrased)

Section 13 (constrained eager loads, `withCount`, `chunkById` vs `lazy`, measured indexes, deterministic order with a
tie-breaker, atomic locks) paraphrases and adapts ideas from Laravel Boost (MIT, Copyright (c) Taylor Otwell),
`laravel/boost` at commit `7d886a5f256dae52cdbf24eaef58e1b42b1387ab`. Reworded and modified for this repo; not a copy.

- https://raw.githubusercontent.com/laravel/boost/7d886a5f256dae52cdbf24eaef58e1b42b1387ab/.ai/laravel/skill/laravel-best-practices/rules/db-performance.md
- https://raw.githubusercontent.com/laravel/boost/7d886a5f256dae52cdbf24eaef58e1b42b1387ab/.ai/laravel/skill/laravel-best-practices/rules/architecture.md

License details: [../THIRD_PARTY.md](../THIRD_PARTY.md).
