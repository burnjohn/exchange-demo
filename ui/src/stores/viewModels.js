// L0 contract: what each screen receives from its store (plan docs/plans/2026-12-02-report-ui-storybook.md).
// Screens never see a ReportPage; components receive pieces of these as props. Executors never change this
// file; a mismatch is a hand-off.
//
// Money values are numbers in USD (not formatted); formatting is the components' job. A side the company has
// no account on is `null` (rendered "—", never $0). Mappers only pick, sort and label what the response holds;
// the one arithmetic they may do is a percent change between two values the response returned (Δ, month to
// month), never a metric formula.

/** @typedef {'loading' | 'ready' | 'empty' | 'no-data' | 'error' | 'forbidden'} ScreenState */

/**
 * @typedef {object} StateInfo
 * @property {ScreenState} state
 * @property {string} [periodLabel]      'Sep–Nov 2026' (loading SR text, no-data copy)
 * @property {string} [dataStartsLabel]  'Oct 2025' (no-data copy)
 * @property {boolean} [lossMakingShown] empty state offers "Show loss-making" when false
 * @property {boolean} [stale]           error with last good data shown greyed "Out of date"
 * @property {{ persona: string, company: string, cabinetLabel: string }} [forbidden]
 */

/**
 * @typedef {object} Delta
 * @property {'up' | 'down' | 'flat' | 'new' | 'lost' | 'none'} kind
 * @property {number | null} percent    6.8 for ▲ 6.8%; null for new / lost / none
 * @property {number | null} [points]   for margin: −0.3 pp
 * @property {number | null} previous   previous-period value, shown in words
 * @property {string} [previousLabel]   'Jun–Aug 2026'
 * @property {string} [firstMonthLabel] 'Oct 2026' when kind = 'new' (cabinets)
 */

/**
 * @typedef {object} MonthPoint
 * @property {string} month        'YYYY-MM'
 * @property {string} label        'Nov 2026'
 * @property {string} short        'N'
 * @property {boolean} selected    inside the selected period (emphasised)
 * @property {number | null} bought
 * @property {number | null} sold
 * @property {number | null} [gross]
 * @property {number | null} [netProfit]
 * @property {number | null} [impressions]
 * @property {number | null} [cpm]
 */

/**
 * @typedef {object} PartialMonth   current, incomplete month: never in the chart (redesign AC-23)
 * @property {string} label         'December'
 * @property {number} value
 */

/**
 * @typedef {object} CompanyRow
 * @property {number} id
 * @property {string} name
 * @property {Array<'buyer' | 'seller'>} sides
 * @property {number | null} sold
 * @property {number | null} bought
 * @property {number | null} soldPrevious    previous-period value as returned (share card)
 * @property {number | null} boughtPrevious
 * @property {number | null} net          bought − sold as returned (`netBoughtSold`); a missing side counts as 0 (canvas: +$231.4K for a buyer-only row)
 * @property {number} netProfit
 * @property {Delta} delta
 * @property {number[]} sparkline        12 monthly net profit values
 * @property {EndpointRow[] | null} [endpoints]  loaded for the expanded row
 * @property {string} [subNote]          'One endpoint: same as the company row.'
 */

/**
 * @typedef {object} EndpointRow
 * @property {number} id
 * @property {string} name     'US-East · OpenRTB 2.5'
 * @property {string} meta     'Seller endpoint'
 * @property {'buyer' | 'seller'} side
 * @property {number | null} sold
 * @property {number | null} bought
 * @property {number | null} net
 * @property {number} netProfit
 * @property {Delta} delta
 */

/**
 * @typedef {object} ExchangeTotals
 * @property {StateInfo} status
 * @property {string} periodLabel            'Sep–Nov 2026'
 * @property {string} previousPeriodLabel    'Jun–Aug 2026'
 * @property {{ netProfit: number, delta: Delta }} hero
 * @property {{ bought: number, boughtDelta: Delta, sold: number, soldDelta: Delta, gross: number,
 *   margin: number, marginDelta: Delta, deduction: number, netProfit: number }} calculation
 * @property {MonthPoint[]} months           12 full months
 * @property {PartialMonth | null} partialMonth
 * @property {CompanyRow[]} rows
 * @property {{ companies: number, sold: number, bought: number, netProfit: number, delta: Delta }} total
 * @property {Filters} filters
 */

/**
 * @typedef {object} Filters
 * @property {'by-company' | 'by-buyer' | 'by-seller' | 'by-region'} reportType
 * @property {string} period          'sep-nov-2026' | 'last-6-months' | 'year-to-date'
 * @property {'month' | 'week' | 'day'} groupBy
 * @property {number | null} managerId
 * @property {boolean} showLossMaking
 * @property {{ periods: Array<{value: string, label: string}>, managers: Array<{id: number, name: string}> }} options
 */

/**
 * @typedef {object} ExchangeByPeriod
 * @property {StateInfo} status
 * @property {'netProfit' | 'dspSpend' | 'sspSpend' | 'netBoughtSold'} metric
 * @property {Array<{ key: string, label: string, partial: boolean }>} periods  at most 13
 * @property {Array<{ id: number, name: string, sides: Array<'buyer'|'seller'>, values: Array<number|null>,
 *   total: number | null, delta: Delta }>} rows
 * @property {{ values: number[], total: number, delta: Delta }} totalRow
 * @property {{ tooMany: boolean, columns: number }} guard   > 13 columns: no grid (redesign AC-18)
 * @property {Filters} filters
 */

/**
 * @typedef {object} Counterpart
 * @property {number | null} id     null for "Other"
 * @property {string} name          'Other (7)' for the rest
 * @property {number} amount
 * @property {number} share         0–100, share of the company's own side
 */

/**
 * @typedef {object} CompanyPanel
 * @property {StateInfo} status
 * @property {number} id
 * @property {string} name
 * @property {Array<'buyer' | 'seller'>} sides
 * @property {string} accounts       linked accounts sentence, or the "not linked yet" note
 * @property {number | null} sold
 * @property {number | null} bought
 * @property {number | null} net
 * @property {number} netProfit
 * @property {{ onPurchases: number, onSales: number } | null} split   null when loss-making (redesign AC-15)
 * @property {boolean} lossMaking
 * @property {MonthPoint[]} months
 * @property {Array<{ title: string, side: 'buyer' | 'seller', items: Counterpart[] }>} counterparts
 */

/**
 * @typedef {object} CabinetHeader
 * @property {'buyer' | 'seller' | 'both'} persona
 * @property {string} personaLabel   'Buyer'
 * @property {string} company        'Apex Demand'
 * @property {Array<{ label: string, to: string, current: boolean }>} nav
 */

/**
 * @typedef {object} SideCabinet  BuyerCabinet and SellerCabinet share this shape
 * @property {StateInfo} status
 * @property {CabinetHeader} header
 * @property {string} periodLabel
 * @property {{ value: number, delta: Delta }} hero          You bought / You sold
 * @property {{ impressions: number, impressionsDelta: Delta, cpm: number, cpmDelta: Delta }} supporting
 * @property {MonthPoint[]} months                            12 full months; empty months value 0 + `selected`
 * @property {PartialMonth | null} partialMonth
 * @property {Array<{ label: string, value: number, impressions: number, cpm: number, change: Delta }>} table
 * @property {{ value: number, impressions: number, cpm: number }} tableTotal
 */

/** @typedef {SideCabinet} BuyerCabinet */
/** @typedef {SideCabinet} SellerCabinet */

/**
 * @typedef {object} BothCabinet
 * @property {StateInfo} status
 * @property {CabinetHeader} header
 * @property {string} periodLabel
 * @property {{ value: number, sentence: string } | null} hero  sold − bought; null if A2 says no
 * @property {{ value: number, delta: Delta }} sold
 * @property {{ value: number, delta: Delta }} bought
 * @property {MonthPoint[]} months
 * @property {PartialMonth | null} partialMonth
 * @property {Array<{ label: string, sold: number, bought: number, net: number }>} table
 * @property {{ sales: string, purchases: string }} links
 */

export {};
