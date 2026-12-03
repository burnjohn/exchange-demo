<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting\Reports;

use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\MetricVisibility as V;
use Exchange\Domain\Reporting\ReportDefinition;

/** Financial Report, tab 1: who sold and who bought what, per period. */
final class FinancialOverview
{
    public const string NAME = 'financial-overview';

    public static function definition(): ReportDefinition
    {
        $dates = ['date', 'dateMonth', 'dateWeek', 'dateYear', 'dateQuarter'];

        return new ReportDefinition(
            name: self::NAME,
            dimensions: [
                ...array_fill_keys($dates, V::Everyone),
                ...array_fill_keys(['dspCompanyName', 'dspCompanyStatus', 'dspCompanyCountry', 'dspIntegrationDateYMD', 'dspCompanyDateLost'], V::BuyerSide),
                ...array_fill_keys(['sspCompanyName', 'sspCompanyStatus', 'sspCompanyCountry', 'sspIntegrationDateYMD', 'sspCompanyDateLost'], V::SellerSide),
                ...array_fill_keys(['potentialDsp', 'potentialSsp', 'dspAccountManager', 'sspAccountManager', 'dspSalesManager', 'sspSalesManager', 'region'], V::ExchangeOnly),
            ],
            metrics: ['sspSpend', 'dspSpend', 'profit', 'netProfit'],
            filters: [
                ...array_fill_keys(['dspCompanyId', 'dspCompanyName', 'dspCompanyStatus', 'dspCompanyCountry', 'dspIntegrationDateYMD', 'dspCompanyDateLost'], V::BuyerSide),
                ...array_fill_keys(['sspCompanyId', 'sspCompanyName', 'sspCompanyStatus', 'sspCompanyCountry', 'sspIntegrationDateYMD', 'sspCompanyDateLost'], V::SellerSide),
                ...array_fill_keys([
                    'profit', 'potentialDsp', 'potentialSsp', 'dspAccountManagerId', 'sspAccountManagerId', 'dspSalesManagerId', 'sspSalesManagerId',
                ], V::ExchangeOnly),
            ],
            dateGroups: [null, 'day', 'month', 'year'],
            personas: [Persona::Exchange, Persona::Buyer, Persona::Seller],
            pivoted: true,
        );
    }
}
