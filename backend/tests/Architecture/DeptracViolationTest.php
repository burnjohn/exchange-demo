<?php

namespace Tests\Architecture;

use PHPUnit\Framework\TestCase;

/**
 * AC6: Deptrac must fail when the Domain depends on Laravel or an outer layer, and the real code must pass.
 * The violation lives in a temporary copy of the config, never in backend/src.
 */
class DeptracViolationTest extends TestCase
{
    private string $backend;

    private string $tmp;

    protected function setUp(): void
    {
        $this->backend = dirname(__DIR__, 2);
        $this->tmp = sys_get_temp_dir().'/deptrac-'.bin2hex(random_bytes(4));
        mkdir($this->tmp.'/src/Domain', 0777, true);
        mkdir($this->tmp.'/src/Infrastructure', 0777, true);
        mkdir($this->tmp.'/src/Application', 0777, true);
        copy($this->backend.'/deptrac.yaml', $this->tmp.'/deptrac.yaml');
    }

    protected function tearDown(): void
    {
        foreach (glob($this->tmp.'/src/*/*.php', GLOB_BRACE) ?: [] as $file) {
            unlink($file);
        }
        foreach ([$this->tmp.'/src/Domain', $this->tmp.'/src/Application', $this->tmp.'/src/Infrastructure', $this->tmp.'/src'] as $dir) {
            @rmdir($dir);
        }
        @unlink($this->tmp.'/deptrac.yaml');
        @rmdir($this->tmp);
    }

    private function deptrac(string $config): array
    {
        $cmd = escapeshellarg($this->backend.'/vendor/bin/deptrac').' analyse --no-progress --config-file='.escapeshellarg($config).' 2>&1';
        exec($cmd, $output, $code);

        return [$code, implode("\n", $output)];
    }

    public function test_the_real_code_has_no_layer_violation(): void
    {
        [$code, $out] = $this->deptrac($this->backend.'/deptrac.yaml');

        $this->assertSame(0, $code, $out);
    }

    public function test_there_is_no_baseline(): void
    {
        $this->assertFileDoesNotExist($this->backend.'/deptrac-baseline.yaml');
        $this->assertDoesNotMatchRegularExpression('/^\s*skip_violations:/m', (string) file_get_contents($this->backend.'/deptrac.yaml'));
    }

    public function test_domain_using_laravel_fails(): void
    {
        file_put_contents($this->tmp.'/src/Domain/Bad.php', "<?php\nnamespace Exchange\\Domain;\nuse Illuminate\\Support\\Str;\nfinal class Bad { public function f(): string { return Str::random(); } }\n");

        [$code, $out] = $this->deptrac($this->tmp.'/deptrac.yaml');

        $this->assertNotSame(0, $code, $out);
        $this->assertStringContainsString('Illuminate', $out);
    }

    public function test_domain_using_infrastructure_fails(): void
    {
        file_put_contents($this->tmp.'/src/Infrastructure/Store.php', "<?php\nnamespace Exchange\\Infrastructure;\nfinal class Store {}\n");
        file_put_contents($this->tmp.'/src/Domain/Bad.php', "<?php\nnamespace Exchange\\Domain;\nuse Exchange\\Infrastructure\\Store;\nfinal class Bad { public function f(): Store { return new Store(); } }\n");

        [$code, $out] = $this->deptrac($this->tmp.'/deptrac.yaml');

        $this->assertNotSame(0, $code, $out);
    }

    public function test_application_using_infrastructure_fails(): void
    {
        file_put_contents($this->tmp.'/src/Infrastructure/Store.php', "<?php\nnamespace Exchange\\Infrastructure;\nfinal class Store {}\n");
        file_put_contents($this->tmp.'/src/Application/UseCase.php', "<?php\nnamespace Exchange\\Application;\nuse Exchange\\Infrastructure\\Store;\nfinal class UseCase { public function f(): Store { return new Store(); } }\n");

        [$code, $out] = $this->deptrac($this->tmp.'/deptrac.yaml');

        $this->assertNotSame(0, $code, $out);
    }
}
