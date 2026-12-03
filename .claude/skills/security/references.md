# Security Skill: References

All URLs below were opened and returned HTTP 200 on 2026-12-01. Laravel links point to the 12.x docs
(the project is on Laravel 12).

## OWASP

- Top 10:2025: https://owasp.org/Top10/2025/en/
- A01:2025 Broken Access Control: https://owasp.org/Top10/2025/A01_2025-Broken_Access_Control/
- API Security Top 10 (2023; BOLA/BOPLA map to scope and exchange-only fields): https://owasp.org/API-Security/editions/2023/en/0x11-t10/
- ASVS: https://owasp.org/www-project-application-security-verification-standard/

### OWASP Cheat Sheet Series

- Laravel: https://cheatsheetseries.owasp.org/cheatsheets/Laravel_Cheat_Sheet.html
- Authorization: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- Mass Assignment: https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html
- SQL Injection Prevention: https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- Input Validation: https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html
- CSRF Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
- Session Management: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- Secrets Management: https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html

## Laravel 12

Fully read for this skill: mass assignment, raw expressions, CSRF, Sanctum SPA authentication, and the authorization page outline.
The other pages were checked to exist and are listed for further reading.

| Topic | URL | Relevant for |
|---|---|---|
| Mass assignment | https://laravel.com/docs/12.x/eloquent#mass-assignment | `$fillable` allowlist, `$guarded`, `preventSilentlyDiscardingAttributes()` |
| Raw expressions and column names | https://laravel.com/docs/12.x/queries#raw-expressions | raw statements are injected as strings; PDO cannot bind column names, so never let input pick column or `order by` names |
| Validation | https://laravel.com/docs/12.x/validation | Form Requests, `validated()`, rule objects |
| Authorization | https://laravel.com/docs/12.x/authorization | Gates, policies, `Gate::authorize`, `can` middleware |
| Authentication | https://laravel.com/docs/12.x/authentication | session guard, `Auth::attempt`, session regeneration |
| CSRF | https://laravel.com/docs/12.x/csrf | `ValidateCsrfToken` in the `web` group; `X-XSRF-TOKEN`; SPAs are pointed at Sanctum |
| Sanctum (SPA authentication) | https://laravel.com/docs/12.x/sanctum#spa-authentication | cookie session, same top-level domain, `statefulApi()`, `/sanctum/csrf-cookie`, `withCredentials`/`withXSRFToken`, `supports_credentials` |
| Session | https://laravel.com/docs/12.x/session | drivers, cookie options |
| Hashing | https://laravel.com/docs/12.x/hashing | `Hash::make`, bcrypt/argon |
| Encryption | https://laravel.com/docs/12.x/encryption | `APP_KEY` |
| Rate limiting | https://laravel.com/docs/12.x/rate-limiting | login and export throttles |
| Configuration | https://laravel.com/docs/12.x/configuration | environment config, `env()` use |
| API Resources | https://laravel.com/docs/12.x/eloquent-resources | explicit response shaping |

## ClickHouse

- Query syntax and query parameters: https://clickhouse.com/docs/sql-reference/syntax#defining-and-using-query-parameters
- Permissions for queries (readonly and related settings): https://clickhouse.com/docs/operations/settings/permissions-for-queries

## Related skills in this repo

- [onion-architecture](../onion-architecture/SKILL.md): where `AccessPolicy`, `MetricRegistry`, `ActorResolver` live
- [laravel-best-practices](../laravel-best-practices/SKILL.md), [clickhouse-best-practices](../clickhouse-best-practices/SKILL.md), [phpunit-testing](../phpunit-testing/SKILL.md)

## Project documents

- `backend/docs/architecture/overview.md`: layers, actor and persona; `docs/architecture/target-architecture.md`: checks
- `docs/specs/abstract-project-spec.md`: CON-04, CON-05, ACC-01..06, EXP-01, DEMO-AC-2
- `docs/product/personas.md`: what each persona never sees
