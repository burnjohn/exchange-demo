<?php

namespace Modules\Statistic\Models;

class PlatformStatisticsEndpointHourly extends ClickHouseBaseModel
{
    protected string $table = 'endpoints_hourly_statistics';

    protected string $connection = 'clickhouse';

    /**
     * @var array<string, string>
     */
    protected array $mappedColumns = [
        'date' => 'toDate(YMD)',
        'dateMonth' => "formatDateTime(YMD, '%Y-%m')",
        'dateWeek' => "concat(toString(toISOYear(YMD)),'-',if(toISOWeek(YMD) < 10,concat('0', toString(toISOWeek(YMD))),toString(toISOWeek(YMD))))",
        'dateYear' => "formatDateTime(YMD, '%Y')",
        'dateHour' => "formatDateTime(YMDH, '%Y-%m-%d %H:00')",
        'dateTime' => 'YMDH',
        'dateQuarter' => "concat(toString(toYear(YMD)), '-Q', toString(toQuarter(YMD)))",
        'dateWithTimeZoneSSP' => "toDate(addHours(toDateTime(YMDH), dictGetInt8('tz_new', 'change_time', (toUInt32(sspId), 'ssp'))))",
        'dateWithTimeZoneDSP' => "toDate(addHours(toDateTime(YMDH), dictGetInt8('tz_new', 'change_time', (toUInt32(dspId), 'dsp'))))",

        'dateMonthWithTimeZoneSSP' => "formatDateTime(addHours(toDateTime(YMDH), dictGetInt8('tz_new', 'change_time', (toUInt32(sspId), 'ssp'))), '%Y-%m')",
        'dateMonthWithTimeZoneDSP' => "formatDateTime(addHours(toDateTime(YMDH), dictGetInt8('tz_new', 'change_time', (toUInt32(dspId), 'dsp'))), '%Y-%m')",
        'dateWeekWithTimeZoneSSP' => "formatDateTime(addHours(toDateTime(YMDH), dictGetInt8('tz_new', 'change_time', (toUInt32(sspId), 'ssp'))), '%Y-%V')",
        'dateWeekWithTimeZoneDSP' => "formatDateTime(addHours(toDateTime(YMDH), dictGetInt8('tz_new', 'change_time', (toUInt32(dspId), 'dsp'))), '%Y-%V')",

        'dateTimeWithTimeZoneSSP' => "addHours(toDateTime(YMDH), dictGetInt8('tz_new', 'change_time', (toUInt32(sspId), 'ssp')))",
        'dateTimeWithTimeZoneDSP' => "addHours(toDateTime(YMDH), dictGetInt8('tz_new', 'change_time', (toUInt32(dspId), 'dsp')))",
        'sspName' => "dictGetString('sa_ssp', 'statname', toUInt64(sspId))",
        'dspName' => "dictGetString('sa_dsp', 'keyname', toUInt64(dspId))",
        'ssp' => "dictGetString('sa_ssp', 'statname', toUInt64(sspId))",
        'dsp' => "dictGetString('sa_dsp', 'keyname', toUInt64(dspId))",
        'dspId' => 'dspId',
        'sspId' => 'sspId',
        'sspCompanyName' => "dictGetString('sa_ssp', 'company_name', toUInt64(sspId))",
        'dspCompanyName' => "dictGetString('sa_dsp', 'company_name', toUInt64(dspId))",
        'scannedByHuman' => "dictGetInt8('sa_ssp', 'scanned_by_human', toUInt64(sspId))",
        'format' => '',
        'typeTraf' => '',
        'appbundle_lower' => '',
        'appbundle' => '',
        'appOrSite' => '',
        'region' => "if(dictGetString('sa_ssp', 'company_name', toUInt64(sspId)) != 'smartyads', dictGetString('sa_ssp', 'region', toUInt64(sspId)),
                                        dictGetString('sa_dsp', 'region', toUInt64(dspId)))",

        'isPrebid' => "dictGetInt8('sa_ssp', 'prebid',  toUInt64(sspId))",
        'isVast' => "dictGetInt8('sa_ssp', 'vast',  toUInt64(sspId))",
        'isPow' => "dictGetInt8('sa_ssp', 'pow',  toUInt64(sspId))",
        'isNimbus' => "dictGetInt8('sa_ssp', 'nimbus',  toUInt64(sspId))",
        'isGetPublica' => "dictGetInt8('sa_ssp', 'getpublica',  toUInt64(sspId))",
        'usePrebid' => "dictGetInt8('sa_dsp', 'use_prebid',  toUInt64(dspId))",
        'useVast' => "dictGetInt8('sa_dsp', 'use_vast',  toUInt64(dspId))",
        'size' => '',
        'our_crid' => '',
        'crid' => '',
        'creativeId_lower' => '',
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
        'pubId' => '',
        'originalPid' => '',
        'sitename' => '',
        'pid' => '',
        'dspSpend' => 'round(SUM(IF(has([7504, 8562, 8563, 1891], dspId) AND not has([2598,8299,8300], sspId), sspSpend, dspSpend)), 4)',
        'dspspend' => 'round(SUM(IF(has([7504, 8562, 8563, 1891], dspId) AND not has([2598,8299,8300], sspId), sspSpend, dspSpend)), 4)',
        'profit' => "round(SUM(IF(has([7504, 8562, 8563, 1891], dspId) AND not has([2598,8299,8300], sspId), sspSpend, dspSpend)) - SUM(multiIf(nopay = 'nopay', 0,has([2598,8299,8300], sspId), dspSpend,sspSpend)), 2)",
        'netProfit' => "round(SUM(
                                            (IF(has([7504, 8562, 8563, 1891], dspId) AND not has([2598,8299,8300], sspId), sspSpend, dspSpend) * ((100 - dictGetInt8('sa_dsp', 'revenue_share', toUInt64(dspId))) / 100))
                                            - multiIf(nopay = 'nopay', 0,has([2598,8299,8300], sspId), dspSpend,sspSpend))
                                        , 2)",
        'margin' => "round(100 - (SUM(
                                        multiIf(
                                            nopay = 'nopay', 0,
                                            has([2598,8299,8300], sspId), dspSpend,
                                            sspSpend
                                        )) / SUM(IF(has([7504, 8562, 8563, 1891], dspId) AND not has([2598,8299,8300], sspId), sspSpend, dspSpend)) * 100), 2)",
        'impressions' => "toUInt64(SUM(IF(nopay = 'nopay', 0, impressions)))",
        'clicks' => '',
        'impspend' => "round(SUM(
                                        multiIf(
                                            nopay = 'nopay', 0,
                                            has([2598,8299,8300], sspId), dspSpend,
                                            sspSpend
                                        )), 4)",
        'sspSpend' => "round(SUM(
                                        multiIf(
                                            nopay = 'nopay', 0,
                                            has([2598,8299,8300], sspId), dspSpend,
                                            sspSpend
                                        )), 4)",
        'bids' => '',
        'conversions' => '',
        'backfills' => '',
        'requests' => '',
        'ctr' => '',
        'ecpmSsp' => "floor(SUM(
                                        multiIf(
                                            nopay = 'nopay', 0,
                                            has([2598,8299,8300], sspId), dspSpend,
                                            sspSpend
                                        )) / SUM(IF(nopay = 'nopay', 0, impressions)) * 1000, 2)",
        'ecpm' => "floor(SUM(IF(has([7504, 8562, 8563, 1891], dspId) AND not has([2598,8299,8300], sspId), sspSpend, dspSpend)) / SUM(IF(nopay = 'nopay', 0, impressions)) * 1000, 2)",
        'ecpmDsp' => "floor(SUM(IF(has([7504, 8562, 8563, 1891], dspId) AND not has([2598,8299,8300], sspId), sspSpend, dspSpend)) / SUM(IF(nopay = 'nopay', 0, impressions)) * 1000, 2)",
        'tmpColumn' => '0',
        'device' => '',
        'revshare' => "dictGetInt8('sa_dsp', 'revenue_share',  toUInt64(dspId))",
        'sspAccountManager' => "dictGetString('sa_exchange_users', 'name',  dictGetUInt64('sa_ssp_company', 'account_manager_id', tuple(dictGetString('sa_ssp', 'company_name', toUInt64(sspId)))))",
        'sspAccountManagerId' => "dictGetUInt64('sa_ssp_company', 'account_manager_id', tuple(dictGetString('sa_ssp', 'company_name', toUInt64(sspId))))",
        'dspAccountManager' => "dictGetString('sa_exchange_users', 'name',  dictGetUInt64('sa_dsp_company', 'account_manager_id', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId)))))",
        'dspAccountManagerId' => "dictGetUInt64('sa_dsp_company', 'account_manager_id', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId))))",
        'dspManager' => "dictGetString('sa_exchange_users', 'name',  dictGetUInt64('sa_dsp_company', 'manager_id', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId)))))",
        'dspManagerId' => "dictGetUInt64('sa_dsp_company', 'manager_id', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId))))",
        'nopay' => 'nopay',
        'sspCompanyId' => "dictGetUInt64('sa_ssp_company', 'id', tuple(dictGetString('sa_ssp', 'company_name', toUInt64(sspId))))",
        'dspCompanyId' => "dictGetUInt32('sa_dsp_company', 'id', tuple(dictGetString('sa_dsp', 'company_name', toUInt64(dspId))))",
        'hour' => 'toHour(YMDH)',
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
        'requestFormat' => '',
        'trafficFormat' => '',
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
        'swymDealName' => "dictGetString('sa_swym_integration', 'name', dspDealId)",
        'swymDealId' => "dictGetUInt32('sa_swym_integration', 'id', dspDealId)",
        'swymMediaCost' => "round(
                dspSpend - (
                    dspSpend *
                    dictGetOrDefault(
                        'sa_swym_integration',
                        'margin',
                        dspDealId,
                        15
                    ) / 100
                ),
                2
            )",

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
