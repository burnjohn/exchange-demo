<?php

namespace Tests\Architecture;

use Illuminate\Support\Facades\Route;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use Tests\TestCase;

/**
 * AC23 (R8): nothing of the legacy code is left. No `Modules\` or `App\` namespace, no route outside /api/v1,
 * no `columns` / free-form `filters[].field` request path and no metric expression outside the registry.
 */
class NoLegacyTest extends TestCase
{
    private string $root;

    protected function setUp(): void
    {
        parent::setUp();
        $this->root = dirname(__DIR__, 3);
    }

    public function test_the_legacy_folders_are_gone(): void
    {
        $this->assertDirectoryDoesNotExist($this->root.'/backend/legacy');
        $this->assertDirectoryDoesNotExist($this->root.'/frontend/legacy');
        $this->assertFileDoesNotExist($this->root.'/backend/routes/web-api.php');
    }

    public function test_no_legacy_namespace_remains_in_php_code(): void
    {
        $offenders = [];
        foreach ($this->phpFiles(['backend/src', 'backend/tests', 'backend/config', 'backend/bootstrap', 'backend/routes', 'database']) as $file) {
            if ($file === __FILE__) {
                continue;
            }
            if (preg_match('/^\s*(namespace|use)\s+(Modules|App)\\\\/m', (string) file_get_contents($file))) {
                $offenders[] = substr($file, strlen($this->root) + 1);
            }
        }

        $this->assertSame([], $offenders, 'These files still use a Modules\\ or App\\ namespace');
    }

    public function test_composer_has_no_legacy_autoload_entry(): void
    {
        $composer = json_decode((string) file_get_contents($this->root.'/backend/composer.json'), true, flags: JSON_THROW_ON_ERROR);

        $this->assertSame(['Exchange\\', 'Database\\Factories\\', 'Database\\Seeders\\'], array_keys($composer['autoload']['psr-4']));
    }

    public function test_every_route_is_under_api_v1(): void
    {
        $outside = [];
        foreach (Route::getRoutes() as $route) {
            $uri = $route->uri();
            if (! str_starts_with($uri, 'api/v1/') && ! in_array($uri, ['up', 'storage/{path}'], true)) {
                $outside[] = $uri;
            }
        }

        $this->assertSame([], $outside);
    }

    public function test_no_request_takes_free_form_columns_or_filter_fields(): void
    {
        foreach ($this->phpFiles(['backend/src/Presentation']) as $file) {
            $source = (string) file_get_contents($file);
            $this->assertDoesNotMatchRegularExpression("/['\"]columns['\"]/", $source, basename($file).' reads `columns`');
            $this->assertDoesNotMatchRegularExpression('/filters\.\*\.field/', $source, basename($file).' reads `filters[].field`');
        }
        $this->assertDirectoryDoesNotExist($this->root.'/backend/src/Presentation/Legacy');
    }

    public function test_metric_expressions_live_only_in_the_registry_and_its_compiler(): void
    {
        $allowed = ['Domain/', 'Infrastructure/ClickHouse/MetricCompiler.php', 'Infrastructure/ClickHouse/Models/Builder.php'];
        $offenders = [];
        foreach ($this->phpFiles(['backend/src']) as $file) {
            $relative = substr($file, strlen($this->root.'/backend/src/'));
            foreach ($allowed as $prefix) {
                if (str_starts_with($relative, $prefix)) {
                    continue 2;
                }
            }
            if (preg_match('/sumMerge|\bSUM\(|sumIf|uniqCombined|\[7504|\[2598/', (string) file_get_contents($file))) {
                $offenders[] = $relative;
            }
        }

        $this->assertSame([], $offenders, 'Metric expressions belong in the registry (Domain) and MetricCompiler');
    }

    public function test_the_deptrac_baseline_is_empty(): void
    {
        $this->assertFileDoesNotExist($this->root.'/backend/deptrac-baseline.yaml');
        $config = (string) preg_replace('/^\s*#.*$/m', '', (string) file_get_contents($this->root.'/backend/deptrac.yaml'));
        $this->assertStringNotContainsString('skip_violations', $config);
        $this->assertStringNotContainsString('legacy', strtolower($config));
    }

    /**
     * @param  list<string>  $dirs  relative to the repository root
     * @return iterable<string>
     */
    private function phpFiles(array $dirs): iterable
    {
        foreach ($dirs as $dir) {
            $path = $this->root.'/'.$dir;
            if (! is_dir($path)) {
                continue;
            }
            foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($path, RecursiveDirectoryIterator::SKIP_DOTS)) as $file) {
                if ($file->getExtension() === 'php') {
                    yield $file->getPathname();
                }
            }
        }
    }
}
