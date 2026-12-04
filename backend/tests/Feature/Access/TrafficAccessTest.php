<?php

declare(strict_types=1);

namespace Tests\Feature\Access;

use Exchange\Domain\Reporting\MetricRegistry;
use Exchange\Domain\Reporting\MetricVisibility;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Reporting\Concerns\SeedsTraffic;
use Tests\TestCase;

/**
 * Traffic charts v2, AC-26 and AC-27: the scope of a buyer or seller comes from the actor. What it may not send is
 * 422 and returns no data; what it gets back holds no net profit, margin, concentration, other company or the other
 * side's money, at any depth.
 */
final class TrafficAccessTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;
    use SeedsTraffic;

    private const array PERIOD = ['from' => '2026-09-01', 'to' => '2026-11-30'];

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
        $this->seedTraffic();
    }

    /**
     * @param  array<string, string>  $headers
     * @param  array<string, mixed>  $extra
     */
    private function traffic(array $headers, array $extra = [], string $measure = 'money'): TestResponse
    {
        return $this->postJson('/api/v1/reports/traffic', ['period' => self::PERIOD, 'measure' => $measure, ...$extra], $headers);
    }

    /**
     * Every key and string of a response, at any depth.
     *
     * @return array{keys: list<string>, strings: list<string>}
     */
    private function walk(mixed $value): array
    {
        $keys = [];
        $strings = [];
        $visit = function (mixed $node) use (&$visit, &$keys, &$strings): void {
            if (is_array($node)) {
                foreach ($node as $key => $child) {
                    if (is_string($key)) {
                        $keys[] = $key;
                    }
                    $visit($child);
                }
            } elseif (is_string($node)) {
                $strings[] = $node;
            }
        };
        $visit($value);

        return ['keys' => $keys, 'strings' => $strings];
    }

    /**
     * @param  array<string, mixed>  $body
     * @param  list<string>  $others  names of other companies that must not appear
     */
    private function assertNothingOfTheExchange(array $body, array $others, string $who): void
    {
        $registry = new MetricRegistry;
        $exchangeOnly = [];
        foreach ($registry->all() as $metric) {
            if ($metric->visibility === MetricVisibility::ExchangeOnly) {
                array_push($exchangeOnly, ...$metric->names());
            }
        }
        $forbidden = [...$exchangeOnly, 'concentration', 'months', 'top5Buyers', 'top5BuyersMonth', 'top5BuyerShare', 'top5SellerShare', 'margin', 'companyId', 'name'];

        $walked = $this->walk($body);
        foreach ($forbidden as $key) {
            $this->assertNotContains($key, $walked['keys'], "$who: key $key");
        }
        $text = json_encode($body, JSON_THROW_ON_ERROR);
        foreach ($others as $name) {
            $this->assertStringNotContainsString($name, $text, "$who: $name");
        }
    }

    public function test_the_exchange_gets_the_whole_exchange_with_concentration(): void
    {
        $body = $this->traffic($this->asExchange())->assertOk()->json();

        $this->assertSame('exchange', $body['side']);
        $this->assertArrayHasKey('concentration', $body);
        $this->assertCount(12, $body['concentration']['months']);
    }

    public function test_ac_27_a_buyer_gets_its_own_side_and_spend_and_nothing_of_the_exchange(): void
    {
        $body = $this->traffic($this->asBuyer($this->apex))->assertOk()->json();

        $this->assertSame('buyer', $body['side']);
        $this->assertContains('wins', array_column($body['funnel'], 'step'));
        $this->assertEqualsWithDelta(250, $body['total'], 0.005); // its dspSpend, not the exchange's net profit (80 - 10)
        $this->assertEqualsWithDelta(250, array_sum(array_map('array_sum', $body['heatmap']['values'])), 0.005);
        $this->assertArrayNotHasKey('concentration', $body);
        $this->assertNothingOfTheExchange($body, ['Sky', 'Moon', 'Beta', 'Bright', 'Mia', 'Noor'], 'buyer');
    }

    public function test_ac_27_a_seller_gets_its_own_side_and_revenue_and_no_wins(): void
    {
        $body = $this->traffic($this->asSeller($this->sky))->assertOk()->json();

        $this->assertSame('seller', $body['side']);
        $this->assertSame(['requests', 'bids', 'impressions', 'clicks'], array_column($body['funnel'], 'step'));
        $this->assertEqualsWithDelta(220, $body['total'], 0.005); // its sspSpend (120 + 70 + 30), not the buyers' spend (360)
        $this->assertArrayNotHasKey('concentration', $body);
        $this->assertNothingOfTheExchange($body, ['Apex', 'Beta', 'Moon', 'Bright', 'Mia', 'Noor'], 'seller');
    }

    public function test_ac_27_the_impressions_measure_leaks_no_money_either(): void
    {
        foreach ([$this->asBuyer($this->apex), $this->asSeller($this->sky)] as $headers) {
            $body = $this->traffic($headers, measure: 'impressions')->assertOk()->json();
            $this->assertIsInt($body['total']);
            $this->assertNothingOfTheExchange($body, ['Sky Supply', 'Apex Demand', 'Beta', 'Moon', 'Bright'], 'impressions');
        }
    }

    public function test_ac_7_a_company_on_both_sides_gets_the_side_it_asks_for_and_only_that_sides_money(): void
    {
        foreach ([$this->asSeller($this->brightSupply), $this->asBuyer($this->brightDemand)] as $headers) {
            $seller = $this->traffic($headers)->assertOk()->json();
            $this->assertSame('seller', $seller['side']);
            $this->assertEqualsWithDelta(40, $seller['total'], 0.005);
            $this->assertNotContains('wins', array_column($seller['funnel'], 'step'));

            $buyer = $this->traffic($headers, ['side' => 'buyer'])->assertOk()->json();
            $this->assertSame('buyer', $buyer['side']);
            $this->assertEqualsWithDelta(60, $buyer['total'], 0.005);

            foreach ([$seller, $buyer] as $body) {
                $this->assertNothingOfTheExchange($body, ['Sky Supply', 'Apex Demand', 'Beta', 'Moon'], 'both-sided');
            }
        }
    }

    public function test_ac_26_a_buyer_or_seller_that_sends_a_company_a_manager_or_a_foreign_side_gets_422_and_no_data(): void
    {
        $cases = [
            'buyer: company' => [$this->asBuyer($this->apex), ['companyId' => $this->companyIds['Beta'], 'side' => 'buyer'], 'companyId'],
            'buyer: company alone' => [$this->asBuyer($this->apex), ['companyId' => $this->companyIds['Apex']], 'companyId'],
            'buyer: manager' => [$this->asBuyer($this->apex), ['managerId' => $this->managers['noor']], 'managerId'],
            'buyer: its own side' => [$this->asBuyer($this->apex), ['side' => 'buyer'], 'side'],
            'buyer: the seller side it does not have' => [$this->asBuyer($this->apex), ['side' => 'seller'], 'side'],
            'seller: company' => [$this->asSeller($this->sky), ['companyId' => $this->companyIds['Moon'], 'side' => 'seller'], 'companyId'],
            'seller: manager' => [$this->asSeller($this->sky), ['managerId' => $this->managers['mia']], 'managerId'],
            'seller: the buyer side it does not have' => [$this->asSeller($this->sky), ['side' => 'buyer'], 'side'],
            'both-sided: a company' => [$this->asSeller($this->brightSupply), ['companyId' => $this->companyIds['Sky'], 'side' => 'seller'], 'companyId'],
            'both-sided: a manager' => [$this->asBuyer($this->brightDemand), ['managerId' => $this->managers['mia']], 'managerId'],
        ];

        foreach ($cases as $name => [$headers, $extra, $field]) {
            $response = $this->traffic($headers, $extra)->assertUnprocessable();
            $response->assertJsonValidationErrors([$field]);
            $this->assertArrayNotHasKey('funnel', $response->json(), $name);
            $this->assertArrayNotHasKey('total', $response->json(), $name);
        }
    }

    public function test_ac_26_the_scope_is_the_actors_whatever_the_request_names(): void
    {
        // A header of Apex with the company of Beta in the body: 422, never Beta's traffic.
        $this->traffic($this->asBuyer($this->apex), ['companyId' => $this->beta->id, 'side' => 'buyer'])->assertUnprocessable();
        // The same body without those fields is Apex's traffic.
        $this->assertEqualsWithDelta(250, $this->traffic($this->asBuyer($this->apex))->assertOk()->json('total'), 0.005);
    }

    public function test_the_shape_is_checked_for_everyone(): void
    {
        foreach ([$this->asExchange(), $this->asBuyer($this->apex), $this->asSeller($this->sky)] as $headers) {
            $this->traffic($headers, ['measure' => 'profit'])->assertUnprocessable();
            $this->traffic($headers, ['side' => 'both'])->assertUnprocessable();
            $this->traffic($headers, ['columns' => ['profit']])->assertUnprocessable();
            $this->traffic($headers, ['period' => ['from' => '2026-11-30', 'to' => '2026-09-01']])->assertUnprocessable();
            $this->traffic($headers, ['period' => ['from' => '2026-09-01', 'to' => "2026-11-30' OR 1=1"]])->assertUnprocessable();
            $this->postJson('/api/v1/reports/traffic', ['period' => self::PERIOD], $headers)->assertUnprocessable();
        }
        $this->traffic($this->asExchange(), ['companyId' => '1; DROP TABLE x', 'side' => 'seller'])->assertUnprocessable();
    }

    public function test_the_exchange_sends_a_company_with_its_side_and_only_for_a_side_the_company_has(): void
    {
        $this->traffic($this->asExchange(), ['companyId' => $this->companyIds['Sky']])->assertUnprocessable()->assertJsonValidationErrors(['side']);
        $this->traffic($this->asExchange(), ['side' => 'seller'])->assertUnprocessable()->assertJsonValidationErrors(['companyId']);
        $this->traffic($this->asExchange(), ['companyId' => $this->companyIds['Sky'], 'side' => 'buyer'])->assertUnprocessable()->assertJsonValidationErrors(['side']);
        $this->traffic($this->asExchange(), ['companyId' => 987654, 'side' => 'seller'])->assertUnprocessable()->assertJsonValidationErrors(['companyId']);

        $body = $this->traffic($this->asExchange(), ['companyId' => $this->companyIds['Sky'], 'side' => 'seller'])->assertOk()->json();
        $this->assertSame('seller', $body['side']);
        $this->assertArrayHasKey('concentration', $body);
    }

    public function test_nobody_at_all_is_401_and_no_persona_is_403(): void
    {
        $this->postJson('/api/v1/reports/traffic', ['period' => self::PERIOD, 'measure' => 'money'])->assertUnauthorized();
        $this->postJson('/api/v1/reports/traffic', ['period' => self::PERIOD, 'measure' => 'money'], ['X-Persona' => 'stranger'])->assertUnauthorized();
        foreach ([$this->asExchange(), $this->asBuyer($this->apex), $this->asSeller($this->sky)] as $headers) {
            $this->assertNotSame(403, $this->traffic($headers)->status());
        }
    }

    public function test_the_route_does_not_open_the_generic_report_route_to_the_traffic_statistics(): void
    {
        $this->postJson('/api/v1/reports/traffic-statistics', ['dateFrom' => '2026-09-01', 'dateTo' => '2026-11-30', 'dimensions' => ['country'], 'metrics' => ['wins']], $this->asExchange())->assertNotFound();
    }
}
