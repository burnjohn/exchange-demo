.PHONY: up down restart logs fresh test golden golden-update shell build lint stan storybook storybook-build ui-tests screens-update

## Start everything: PHP, nginx, Vite dev server, MySQL, ClickHouse (first run also seeds demo data)
up:
	docker compose up -d --build

down:
	docker compose down

restart:
	docker compose restart backend frontend

logs:
	docker compose logs -f backend frontend

## Recreate MySQL + ClickHouse databases and regenerate demo data
fresh:
	docker compose exec backend php artisan workshop:setup --fresh

## PHPUnit on separate workshop_test databases (demo data is not touched); Golden runs on its own, it shares ClickHouse
test:
	docker compose exec backend php artisan test --compact --testsuite=Unit,Feature,Contract,Architecture,Database
	docker compose exec backend php artisan test --compact --testsuite=Golden

## Golden snapshots only: today's API responses and exports on a frozen demo seed (also part of `make test`)
golden:
	docker compose exec backend php artisan test --compact --testsuite=Golden

## Rewrite the golden snapshots. Commit the diff only together with the spec that approves it
golden-update:
	docker compose exec -e GOLDEN_UPDATE=1 backend php artisan test --compact --testsuite=Golden

shell:
	docker compose exec backend bash

## Production assets into frontend/dist (served when WEB_CONF=dist.conf)
build:
	docker compose exec frontend npm run build

## Storybook of the report UI at http://localhost:6006 (mock data: no backend, database or network needed)
storybook:
	docker compose exec frontend npm run storybook

## Static Storybook into frontend/storybook-static (what ui-tests and the CI artifact use)
storybook-build:
	docker compose exec -T frontend npm run build-storybook -- --quiet

## Browser checks on the static build: every story (render, play, axe, reduced motion, offline), then screenshots
ui-tests: storybook-build
	docker compose run --rm ui-tests stories
	docker compose run --rm ui-tests screens

## Rewrite screenshot baselines (frontend/tests/ui/__screenshots__); review the PNG diff in the PR
screens-update: storybook-build
	docker compose run --rm ui-tests screens --update

lint:
	docker compose exec backend vendor/bin/pint

## PHPStan (Larastan); errors that existed before CI are listed in phpstan-baseline.neon
stan:
	docker compose exec backend vendor/bin/phpstan analyse
