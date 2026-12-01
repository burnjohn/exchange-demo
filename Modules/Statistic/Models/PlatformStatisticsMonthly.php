<?php

namespace Modules\Statistic\Models;

class PlatformStatisticsMonthly extends ClickHouseBaseModel
{
    protected string $table = 'monthly_platform_statistics';

    protected string $connection = 'clickhouse';

    // DSP_SPEND_COLUMN = "IF(dspId = 1891 AND not has([2598,8299,8300], sspId), sspSpend, dspSpend)";
    // SSP_SPEND_COLUMN = "IF(has([2598,8299,8300], sspId), dspSpend, sspSpend)";

    /**
     * @var array<string, string>
     */
    protected array $mappedColumns = [
        'YMD' => 'month',
        'date' => 'toDate(month)',
        'dateMonth' => "formatDateTime(month, '%Y-%m')",
        'dateWeek' => "concat(toString(toISOYear(month)),'-',if(toISOWeek(month) < 10,concat('0', toString(toISOWeek(month))),toString(toISOWeek(month))))",
        'dateYear' => "formatDateTime(month, '%Y')",
        'dateHour' => "formatDateTime(month, '%Y-%m-%d %H:00')",
        'dateTime' => 'month',
        'dateQuarter' => "concat(toString(toYear(month)), '-Q', toString(toQuarter(month)))",
        'dateWithTimeZoneSSP' => 'toDate(month)',
        'dateWithTimeZoneDSP' => 'toDate(month)',

        'dateMonthWithTimeZoneSSP' => "formatDateTime(month, '%Y-%m')",
        'dateMonthWithTimeZoneDSP' => "formatDateTime(month, '%Y-%m')",
        'dateWeekWithTimeZoneSSP' => "formatDateTime(month, '%Y-%V')",
        'dateWeekWithTimeZoneDSP' => "formatDateTime(month, '%Y-%V')",

        'dateTimeWithTimeZoneSSP' => 'month',
        'dateTimeWithTimeZoneDSP' => 'month',
        'sspName' => "dictGetString('sa_ssp', 'statname', toUInt64(sspId))",
        'dspName' => "dictGetString('sa_dsp', 'keyname', toUInt64(dspId))",
        'ssp' => "dictGetString('sa_ssp', 'statname', toUInt64(sspId))",
        'dsp' => "dictGetString('sa_dsp', 'keyname', toUInt64(dspId))",
        'sspCompanyName' => "dictGetString('sa_ssp', 'company_name', toUInt64(sspId))",
        'dspCompanyName' => "dictGetString('sa_dsp', 'company_name', toUInt64(dspId))",
        'scannedByHuman' => "dictGetInt8('sa_ssp', 'scanned_by_human', toUInt64(sspId))",
        'format' => "dictGetString('formats', 'format', toUInt64(trafficType))",
        'typeTraf' => "dictGetString('formats', 'format', toUInt64(trafficType))",
        'appbundle_lower' => 'lower(if(isApp, source, siteAppName))',
        'appbundle' => 'if(isApp, source, siteAppName)',
        'appOrSite' => "if(isApp, 'app', 'site')",
        'region' => "if(dictGetString('sa_ssp', 'company_name', toUInt64(sspId)) != 'smartyads', dictGetString('sa_ssp', 'region', toUInt64(sspId)),
                                        dictGetString('sa_dsp', 'region', toUInt64(dspId)))",

        'isPrebid' => "dictGetInt8('sa_ssp', 'prebid',  toUInt64(sspId))",
        'isVast' => "dictGetInt8('sa_ssp', 'vast',  toUInt64(sspId))",
        'isPow' => "dictGetInt8('sa_ssp', 'pow',  toUInt64(sspId))",
        'isNimbus' => "dictGetInt8('sa_ssp', 'nimbus',  toUInt64(sspId))",
        'isGetPublica' => "dictGetInt8('sa_ssp', 'getpublica',  toUInt64(sspId))",
        'usePrebid' => "dictGetInt8('sa_dsp', 'use_prebid',  toUInt64(dspId))",
        'useVast' => "dictGetInt8('sa_dsp', 'use_vast',  toUInt64(dspId))",
        'size' => "concat( toString(`width`), 'x', toString(`height`))",
        'our_crid' => "CONCAT(toString(dspId), '_', creativeId)",
        'crid' => 'creativeId',
        'creativeId_lower' => 'lower(creativeId)',
        'sspIntegration' => "multiIf(
                                        dictGetInt8('sa_ssp', 'prebid',  toUInt64(sspId)) == 1 AND dictGetInt8('sa_ssp', 'pow',  toUInt64(sspId)) == 0, 'prebid',
                                        dictGetInt8('sa_ssp', 'vast',  toUInt64(sspId)) == 1 , 'vast',
                                        dictGetInt8('sa_ssp', 'pow',  toUInt64(sspId)) == 1 , 'pow',
                                        dictGetInt8('sa_ssp', 'nimbus',  toUInt64(sspId)) == 1 , 'nimbus',
                                        dictGetInt8('sa_ssp', 'getpublica',  toUInt64(sspId)) == 1 , 'getpublica',
                                        'rtb')",
        'dspIntegration' => "multiIf(
                                        dictGetInt8('sa_dsp', 'use_prebid',  toUInt64(dspId)) == 1, 'prebid',
                                        dictGetInt8('sa_dsp', 'use_vast',  toUInt64(dspId)) == 1 , 'vast',
                                        'rtb')",
        'pubId' => 'originalPubId',
        'originalPid' => 'originalPubId',
        'sitename' => 'siteAppName',
        'pid' => 'publisherId',
        'dspSpend' => 'round(sumMerge(IF(has([7504, 8562, 8563, 1891], dspId) AND not has([2598,8299,8300], sspId), sspSpend, dspSpend) ), 4)',
        'dspspend' => 'round(sumMerge(IF(has([7504, 8562, 8563, 1891], dspId) AND not has([2598,8299,8300], sspId), sspSpend, dspSpend)), 4)',
        'profit' => "round(
                                            sumMerge(IF(has([7504, 8562, 8563, 1891], dspId) AND not has([2598,8299,8300], sspId), sspSpend, dspSpend))
                                            -
                                            sumMerge(multiIf(
                                                       inventoryId = 'nopay',
                                                       arrayReduce('sumState', [toFloat32(0.0)]),
                                                       has([2598,8299,8300], sspId),
                                                       dspSpend,
                                                       sspSpend
                                                )
                                             )
                                         ,2)",

        // Formula netProfit = DSP Spend × (1 − Revshare / 100) − SSP Spend − SWYM Deduction (only for deals from sa_swym_deals)
        'netProfit' => "round(
                SUM(
                    finalizeAggregation(
                        IF(
                            has([7504, 8562, 8563, 1891], dspId)
                            AND NOT has([2598,8299,8300], sspId),
                            sspSpend,
                            dspSpend
                        )
                    ) * ((100 - dictGetInt8('sa_dsp', 'revenue_share', toUInt64(dspId))) / 100)
                    - finalizeAggregation(
                        multiIf(
                            inventoryId = 'nopay',
                            arrayReduce('sumState', [toFloat32(0.0)]),
                            has([2598,8299,8300], sspId),
                            dspSpend,
                            sspSpend
                        )
                    )
                )
                -
                SUMIf(
                    finalizeAggregation(dspSpend) * dictGetUInt32('sa_swym_deals', 'margin', toUInt64OrZero(dspDealId)) / 100,
                    dictHas('sa_swym_deals', toUInt64OrZero(dspDealId))
                ),
                2
            )",
        // Formula margin = (DSP Spend − SSP Spend + SWYM Margin) / DSP Spend × 100, SWYM Margin = DSP Spend × swymMargin / 100 (only for deals from sa_swym_deals)
        'margin' => "round(
                (
                    sumMerge(
                        IF(
                            has([7504, 8562, 8563, 1891], dspId)
                            AND NOT has([2598,8299,8300], sspId),
                            sspSpend,
                            dspSpend
                        )
                    )
                    -
                    sumMerge(
                        multiIf(
                            inventoryId = 'nopay',
                            arrayReduce('sumState', [toFloat32(0.0)]),
                            has([2598,8299,8300], sspId),
                            dspSpend,
                            sspSpend
                        )
                    )
                    +
                    SUMIf(
                        finalizeAggregation(dspSpend) * dictGetUInt32('sa_swym_deals', 'margin', toUInt64OrZero(dspDealId)) / 100,
                        dictHas('sa_swym_deals', toUInt64OrZero(dspDealId))
                    )
                )
                / nullIf(
                    sumMerge(
                        IF(
                            has([7504, 8562, 8563, 1891], dspId)
                            AND NOT has([2598,8299,8300], sspId),
                            sspSpend,
                            dspSpend
                        )
                    ),
                    0
                )
                * 100,
                2
            )",
        'impressions' => 'toUInt64(sumMerge(impressions))',
        'clicks' => 'sumMerge(clicks)',
        'impspend' => "round(sumMerge(
                                               multiIf(
                                                       inventoryId = 'nopay',
                                                       arrayReduce('sumState', [toFloat32(0.0)]),
                                                       has([2598,8299,8300], sspId),
                                                       dspSpend,
                                                       sspSpend
                                                )
                                             ), 4)",
        'sspSpend' => "round(sumMerge(
                                               multiIf(
                                                       inventoryId = 'nopay',
                                                       arrayReduce('sumState', [toFloat32(0.0)]),
                                                       has([2598,8299,8300], sspId),
                                                       dspSpend,
                                                       sspSpend
                                                )
                                             ), 4)",
        'bids' => 'sumMerge(bids)',
        'conversions' => 'sumMerge(conversions)',
        'backfills' => 'sumMerge(backfills)',
        'requests' => 'sumMerge(requests)',
        'ctr' => 'round(sumMerge(clicks) / sumMerge(impressions) * 100, 2)',
        'ecpmSsp' => "floor(sumMerge(
                                               multiIf(
                                                       inventoryId = 'nopay',
                                                       arrayReduce('sumState', [toFloat32(0.0)]),
                                                       has([2598,8299,8300], sspId),
                                                       dspSpend,
                                                       sspSpend
                                                )
                                             ) / sumMerge(impressions) * 1000, 2)",
        'ecpm' => 'floor(sumMerge(IF(has([7504, 8562, 8563, 1891], dspId) AND not has([2598,8299,8300], sspId), sspSpend, dspSpend)) / sumMerge(impressions) * 1000, 2)',
        'ecpmDsp' => 'floor(sumMerge(IF(has([7504, 8562, 8563, 1891], dspId) AND not has([2598,8299,8300], sspId), sspSpend, dspSpend)) / sumMerge(impressions) * 1000, 2)',
        'tmpColumn' => '0',
        'device' => "dictGetString('sa_deviceType', 'format', toUInt64(deviceType))",
        'revshare' => '0',
        'sspAccountManager' => "dictGetString('sa_exchange_users', 'name',  dictGetUInt64('sa_ssp_company', 'account_manager_id', tuple(dictGetString('sa_ssp', 'company_name', toUInt64(sspId)))))",
        'sspAccountManagerId' => "dictGetUInt64('sa_ssp_company', 'account_manager_id', tuple(dictGetString('sa_ssp', 'company_name', toUInt64(sspId))))",
        'dspAccountManager' => "dictGetString('sa_exchange_users', 'name',  dictGetUInt64('sa_dsp_company', 'account_manager_id', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId)))))",
        'dspAccountManagerId' => "dictGetUInt64('sa_dsp_company', 'account_manager_id', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId))))",
        'dspManager' => "dictGetString('sa_exchange_users', 'name',  dictGetUInt64('sa_dsp_company', 'manager_id', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId)))))",
        'dspManagerId' => "dictGetUInt64('sa_dsp_company', 'manager_id', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId))))",
        'nopay' => 'inventoryId',
        'sspCompanyId' => "dictGetUInt64('sa_ssp_company', 'id', tuple(dictGetString('sa_ssp', 'company_name', toUInt64(sspId))))",
        'dspCompanyId' => "dictGetUInt32('sa_dsp_company', 'id', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId))))",
        'hour' => '0',
        'humanSafeSources' => "JSONExtractBool(dictGetString('sa_dsp', 'traffic_quality_settings', toUInt64(dspId)),'Human')",
        'potential' => "dictGetString('sa_dsp_company', 'potential', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId))))",
        'potentialSsp' => "dictGetString('sa_ssp_company', 'potential', tuple(dictGetString('sa_ssp', 'company_name', toUInt64(sspId))))",
        'potentialDsp' => "dictGetString('sa_dsp_company', 'potential', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId))))",
        'uniqueCompaniesCount' => "uniqCombined(dictGetString('sa_dsp', 'company_name', toUInt64(dspId)))",
        'sspSalesManager' => "dictGetString('sa_exchange_users', 'name',  dictGetUInt64('sa_ssp_company', 'manager_id', tuple(dictGetString('sa_ssp', 'company_name', toUInt64(sspId)))))",
        'sspSalesManagerId' => "dictGetUInt64('sa_ssp_company', 'manager_id', tuple(dictGetString('sa_ssp', 'company_name', toUInt64(sspId))))",
        'dspSalesManager' => "dictGetString('sa_exchange_users', 'name',  dictGetUInt64('sa_dsp_company', 'manager_id', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId)))))",
        'dspSalesManagerId' => "dictGetUInt64('sa_dsp_company', 'manager_id', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId))))",
        'dspIntegrationDate' => "dictGetDateTime('sa_dsp_company', 'integration_date', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId))))",
        'sspIntegrationDate' => "dictGetDateTime('sa_ssp_company', 'integration_date', tuple(dictGetString('sa_ssp', 'company_name', toUInt64(sspId))))",
        'requestFormat' => "multiIf(
                                            requestType = 1, 'MobWeb',
                                            requestType = 2, 'Desktop',
                                            requestType = 3, 'In-app',
                                            requestType = 4, 'CTV',
                                            requestType = 5, 'Rewarded',
                                            'none'
                                        )",
        'trafficFormat' => "multiIf(
                                            trafficType = 1, 'banner',
                                            trafficType IN [2,5,6], 'video',
                                            trafficType = 3, 'native',
                                            trafficType = 4, 'pop',
                                            trafficType = 8, 'audio',
                                            'none'
                                        )",
        'dspIntegrationDateYMD' => "toDate(
                dictGet(
                    'sa_dsp_company',
                    'integration_date',
                    tuple(
                        dictGetString(
                            'sa_dsp',
                            'company_name',
                            toUInt64(dspId)
                        )
                    )
                )
            )",
        'sspIntegrationDateYMD' => "toDate(
                dictGet(
                    'sa_ssp_company',
                    'integration_date',
                    tuple(
                        dictGetString(
                            'sa_ssp',
                            'company_name',
                            toUInt64(sspId)
                        )
                    )
                )
            )",
        'dealId' => 'dspDealId',
        'swymDealId' => 'dspDealId',
        'swymDealName' => "dictGetString('sa_swym_deals', 'name', dspDealId)",
        'isSwymDeal' => "dictHas('sa_swym_deals', toUInt64OrZero(dspDealId))",
        'swymMargin' => "dictGetUInt32('sa_swym_deals', 'margin', toUInt64OrZero(dspDealId))",

        // Formula swymRevshare = SUM(dspSpend * swymMargin) / SUM(dspSpend)
        'swymRevshare' => "SUM(
                IF(
                    dictHas('sa_swym_deals', toUInt64OrZero(dspDealId)),
                    dspSpend * dictGetUInt32('sa_swym_deals', 'margin', toUInt64OrZero(dspDealId)),
                    0
                )
            ) / nullIf(
                SUMIf(
                    dspSpend,
                    dictHas('sa_swym_deals', toUInt64OrZero(dspDealId))
                ),
                0
            )",
        'swymMediaCost' => "round(SUM( dspSpend - (dspSpend * dictGetOrDefault('sa_swym_deals', 'margin', dspDealId, 15) / 100) ), 4)",
        'sspCompanyStatus' => "dictGetString('sa_ssp_company', 'status', tuple(dictGetString('sa_ssp', 'company_name', toUInt64(sspId))))",
        'dspCompanyStatus' => "dictGetString('sa_dsp_company', 'status', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId))))",
        'sspCompanyCountry' => "dictGetString('sa_ssp_company', 'country', tuple(dictGetString('sa_ssp', 'company_name', toUInt64(sspId))))",
        'dspCompanyCountry' => "dictGetString('sa_dsp_company', 'country', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId))))",
        'dspCompanyDateLost' => "
            toDate(
                dictGet(
                    'sa_dsp_company',
                    'date_lost',
                    tuple(
                        dictGetString(
                            'sa_dsp',
                            'company_name',
                            toUInt64(dspId)
                        )
                    )
                )
            )
        ",

        'sspCompanyDateLost' => "
            toDate(
                dictGet(
                    'sa_ssp_company',
                    'date_lost',
                    tuple(
                        dictGetString(
                            'sa_ssp',
                            'company_name',
                            toUInt64(sspId)
                        )
                    )
                )
            )
        ",
    ];
}
