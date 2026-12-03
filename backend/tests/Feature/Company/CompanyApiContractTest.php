<?php

namespace Tests\Feature\Company;

use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Testing\TestResponse;
use Tests\Contract\OpenApiValidator;
use Tests\TestCase;

/** The company endpoints answer in the shapes backend/api/openapi.yaml documents. */
class CompanyApiContractTest extends TestCase
{
    use DatabaseTruncation;

    public function test_company_endpoints_conform_to_the_contract(): void
    {
        $supply = SspCompany::factory()->create(['name' => 'Pixelwave Publishing']);
        $demand = DspCompany::factory()->create(['name' => 'Pixel Wave Publishing']);
        $exchange = ['X-Persona' => 'exchange'];

        $this->assertConforms('/companies/link-suggestions', 'get', $this->getJson('/api/v1/companies/link-suggestions', $exchange));
        $this->assertConforms('/companies/links', 'post', $this->postJson('/api/v1/companies/links', ['supplyAccountId' => $supply->id, 'demandAccountId' => $demand->id], $exchange));
        $this->assertConforms('/companies/links', 'get', $this->getJson('/api/v1/companies/links', $exchange));
        $this->assertConforms('/companies/links', 'post', $this->postJson('/api/v1/companies/links', ['supplyAccountId' => $supply->id, 'demandAccountId' => $demand->id], $exchange));
        $this->assertConforms('/companies/links', 'get', $this->getJson('/api/v1/companies/links', ['X-Persona' => 'buyer', 'X-Company-Id' => (string) $demand->id]));
        $this->assertConforms('/companies/links', 'get', $this->getJson('/api/v1/companies/links'));
    }

    private function assertConforms(string $path, string $method, TestResponse $response): void
    {
        $this->assertSame(
            [],
            (new OpenApiValidator)->validateResponse($path, $method, $response->getStatusCode(), $response->json()),
            "$method $path answered {$response->getStatusCode()}: ".substr((string) $response->getContent(), 0, 300),
        );
    }
}
