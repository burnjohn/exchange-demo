<?php

namespace Tests\Architecture;

use PHPUnit\Framework\TestCase;

/**
 * AC3: the repository is three parts (backend/, frontend/, database/) with a compose service per part.
 * Paths are resolved from the repository root as the backend container sees it (/var/www) or on the host.
 */
class LayoutTest extends TestCase
{
    private string $root;

    protected function setUp(): void
    {
        $this->root = dirname(__DIR__, 3);
    }

    public function test_each_part_has_its_manifest(): void
    {
        $this->assertFileExists($this->root.'/backend/composer.json');
        $this->assertFileExists($this->root.'/frontend/package.json');
    }

    public function test_database_part_has_its_folders(): void
    {
        foreach (['mysql', 'clickhouse', 'seed', 'tests'] as $folder) {
            $this->assertDirectoryExists($this->root.'/database/'.$folder, "database/$folder is missing");
        }
    }

    public function test_the_legacy_layout_is_gone_from_the_repository_root(): void
    {
        foreach (['app', 'Modules', 'resources', 'routes', 'config', 'composer.json', 'package.json', 'database/migrations', 'database/seeders', 'database/factories'] as $path) {
            $this->assertFileDoesNotExist($this->root.'/'.$path, "$path must live inside a part");
        }
    }

    public function test_compose_defines_a_service_per_part(): void
    {
        $compose = (string) file_get_contents($this->root.'/docker-compose.yml');

        foreach (['backend', 'frontend', 'web', 'mysql', 'clickhouse'] as $service) {
            $this->assertMatchesRegularExpression('/^    '.$service.':$/m', $compose, "service $service is missing");
        }
    }

    public function test_the_frontend_container_mounts_only_the_frontend_part(): void
    {
        $compose = (string) file_get_contents($this->root.'/docker-compose.yml');

        preg_match('/^    frontend:\n(.*?)(?=^    \w+:\n|^\w+:)/ms', $compose, $block);
        $this->assertNotEmpty($block, 'frontend service block not found');
        $this->assertStringContainsString('./frontend:/var/www/frontend', $block[1]);
        $this->assertDoesNotMatchRegularExpression('#-\s+\./(?!frontend:)[^:\s]*:#', $block[1], 'the frontend service mounts something besides frontend/');
    }
}
