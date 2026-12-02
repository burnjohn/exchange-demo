<?php

namespace Tests\Golden;

use Carbon\Carbon;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Testing\TestResponse;
use Modules\Statistic\Services\ClickHouseSchemaService;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Tests\TestCase;

/**
 * Golden snapshots: today's API responses on the demo seed, pinned before the refactoring
 * (R0 in docs/specs/2026-12-02-migration-to-target-architecture.md).
 *
 * The seed is generated once per run with a frozen clock, on the workshop_test databases.
 * A changed number fails the test. To accept a change that an approved spec lists, run `make golden-update`
 * and commit the snapshot diff together with that spec.
 */
class GoldenSnapshotTest extends TestCase
{
    /** The demo seed is anchored to "now"; golden runs freeze it at this moment. */
    public const string SEED_DATE = '2026-12-01 12:00:00';

    private static bool $isSeeded = false;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow(self::SEED_DATE);
        CarbonImmutable::setTestNow(self::SEED_DATE);

        if (! self::$isSeeded) {
            $this->seedDemoData();
            self::$isSeeded = true;
        }
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        CarbonImmutable::setTestNow();

        parent::tearDown();
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    #[DataProvider('cases')]
    public function test_response_matches_snapshot(string $route, array $payload, bool $export = false): void
    {
        $response = $this->postJson(route($route), $payload);
        $response->assertOk();

        $this->assertMatchesSnapshot($export ? $this->exportContent($response) : $this->jsonContent($response));
    }

    /**
     * @return array<string, array{0: string, 1: array<string, mixed>, 2: bool}>
     */
    public static function cases(): array
    {
        return array_map(
            fn (array $case): array => [$case['route'], $case['payload'], $case['export'] ?? false],
            GoldenCases::all(),
        );
    }

    /**
     * migrate:fresh + the full demo seed. Other test classes truncate these tables, so the data is
     * created here and not shared with them.
     */
    private function seedDemoData(): void
    {
        $this->artisan('migrate:fresh', ['--force' => true]);
        $schemaService = $this->app->make(ClickHouseSchemaService::class);
        $schemaService->install(fresh: true);
        $this->seed(DatabaseSeeder::class);
        $schemaService->reloadDictionaries();
    }

    private function jsonContent(TestResponse $response): string
    {
        return json_encode(
            $response->json(),
            JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION,
        )."\n";
    }

    private function exportContent(TestResponse $response): string
    {
        $base = $response->baseResponse;
        $this->assertInstanceOf(BinaryFileResponse::class, $base);

        return (string) file_get_contents($base->getFile()->getPathname());
    }

    private function assertMatchesSnapshot(string $actual): void
    {
        $name = (string) $this->dataName();
        $extension = str_starts_with($name, 'export-') ? 'csv' : 'json';
        $path = __DIR__.'/snapshots/'.$name.'.'.$extension;

        if (getenv('GOLDEN_UPDATE') === '1') {
            if (! is_dir(dirname($path))) {
                mkdir(dirname($path), 0755, true);
            }
            file_put_contents($path, $actual);
            $this->markTestIncomplete("Snapshot written: tests/Golden/snapshots/{$name}.{$extension}");
        }

        $this->assertFileExists($path, "No golden snapshot {$name}. Create it with `make golden-update`.");
        $this->assertSame(
            file_get_contents($path),
            $actual,
            "Golden snapshot {$name} changed. If an approved spec lists this change, run `make golden-update`.",
        );
    }
}
