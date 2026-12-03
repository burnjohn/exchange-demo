<?php

namespace Tests\Feature\Access;

use Illuminate\Foundation\Testing\DatabaseTruncation;
use Tests\Feature\Access\Concerns\SeedsMarket;
use Tests\TestCase;

/**
 * AC15: the persona headers count only while DEMO_PERSONA_SWITCHER is on.
 */
class PersonaSwitcherConfigTest extends TestCase
{
    use DatabaseTruncation;
    use SeedsMarket;

    public function test_with_the_switcher_off_the_headers_are_ignored_and_the_request_is_401(): void
    {
        config(['exchange.persona_switcher' => false]);

        $this->getJson('/api/v1/me', $this->asExchange())->assertUnauthorized();
        $this->postJson('/api/v1/reports/financial-overview', $this->overviewPayload(), $this->asExchange())->assertUnauthorized();
    }

    public function test_with_the_switcher_on_the_headers_select_the_actor(): void
    {
        config(['exchange.persona_switcher' => true]);

        $this->getJson('/api/v1/me', $this->asExchange())->assertOk()->assertJsonPath('persona', 'exchange');
    }
}
