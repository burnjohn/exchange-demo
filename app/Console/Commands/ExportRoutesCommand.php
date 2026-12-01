<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Routing\Route;
use Illuminate\Routing\Router;
use Illuminate\Support\Facades\File;

class ExportRoutesCommand extends Command
{
    /**
     * @var string
     */
    protected $signature = 'routes:export';

    /**
     * @var string
     */
    protected $description = 'Export named routes to resources/js/routes.json for the frontend route() helper';

    public function handle(Router $router): int
    {
        $routes = collect($router->getRoutes()->getRoutes())
            ->filter(fn (Route $route): bool => $route->getName() !== null && str_starts_with($route->uri(), 'web-api/'))
            ->mapWithKeys(fn (Route $route): array => [$route->getName() => $route->uri()])
            ->sortKeys();

        $path = resource_path('js/routes.json');
        File::put($path, $routes->toJson(JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES).PHP_EOL);

        $this->components->info(sprintf('Exported %d routes to [%s].', $routes->count(), $path));

        return self::SUCCESS;
    }
}
