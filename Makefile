.PHONY: up down restart logs fresh test golden golden-update shell build lint stan routes

## Start everything: PHP, nginx, Vite dev server, MySQL, ClickHouse (first run also seeds demo data)
up:
	docker compose up -d --build

down:
	docker compose down

restart:
	docker compose restart app node

logs:
	docker compose logs -f app node

## Recreate MySQL + ClickHouse databases and regenerate demo data
fresh:
	docker compose exec app php artisan workshop:setup --fresh

## PHPUnit on separate workshop_test databases (demo data is not touched)
test:
	docker compose exec app php artisan test --compact

## Golden snapshots only: today's API responses and exports on a frozen demo seed (also part of `make test`)
golden:
	docker compose exec app php artisan test --compact --testsuite=Golden

## Rewrite the golden snapshots. Commit the diff only together with the spec that approves it
golden-update:
	docker compose exec -e GOLDEN_UPDATE=1 app php artisan test --compact --testsuite=Golden

shell:
	docker compose exec app bash

## Production assets into public/build (used when the Vite dev server is stopped)
build:
	docker compose exec node npm run build

lint:
	docker compose exec app vendor/bin/pint

## PHPStan (Larastan); errors that existed before CI are listed in phpstan-baseline.neon
stan:
	docker compose exec app vendor/bin/phpstan analyse

## Regenerate resources/js/routes.json after adding or renaming API routes
routes:
	docker compose exec app php artisan routes:export
