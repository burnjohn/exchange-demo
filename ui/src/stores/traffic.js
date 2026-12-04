// Traffic charts (spec 2026-12-03-traffic-charts-v2): request → `traffic` response → the view model of a screen.
// The API returns sums and counts and no copy; reports/traffic.js divides them for display and words every sentence,
// this file only chooses what to ask for (the actor's scope, the filters) and assembles the cards.
import { REFERENCES, REPORTS } from '../api/contract.js';
import {
    concentrationView, countriesView, devicesView, emptyText, funnelAria, funnelRows, funnelSentence, funnelTable, funnelVoice, heatmapView,
    labelMap, partialNote, rangeText,
} from '../reports/traffic.js';
import { MANAGERS } from './exchange.js';
import { currentMonth, defaultPeriodKey, monthLong, periodOptions, resolvePeriod } from './periods.js';
import * as R from './requests.js';

/** The Measure filter of the exchange: "Net profit" | "Impressions" (a cabinet words the money by its side). */
export const MEASURE_OPTIONS = Object.freeze([
    { value: 'money', label: 'Net profit' },
    { value: 'impressions', label: 'Impressions' },
]);

/** The Measure switch of a cabinet: the money is the side's own ("Your spend" for a buyer, "Your revenue" for a seller). */
export const cabinetMeasureOptions = (side) => [
    { value: 'money', label: side === 'buyer' ? 'Your spend' : 'Your revenue' },
    { value: 'impressions', label: 'Impressions' },
];

/** What a cabinet asks for: its own period and measure, no company and no manager. */
export const cabinetTrafficFilters = (period, measure) => ({ period, measure, company: '', managerId: null });

export const THIS_MONTH = 'this-month';

/** Period options of the traffic screens: the usual ones and the month so far (the partial-month state). */
export const trafficPeriodOptions = (today) => [...periodOptions(today), { value: THIS_MONTH, label: `${monthLong(currentMonth(today))} so far` }];

/** Resolves a period key; the month so far runs from its first day to today (the server says it is partial). */
export function resolveTrafficPeriod(key, today) {
    if (key !== THIS_MONTH) return resolvePeriod(key, today);
    const month = currentMonth(today);
    return { key, from: `${month}-01`, to: today, label: `${monthLong(month)} so far`, months: [month] };
}

/** `12:buyer` ↔ { companyId: 12, side: 'buyer' }: the one value the "Company and side" select holds. */
export const companyKey = (companyId, side) => `${companyId}:${side}`;
export function parseCompanyKey(key) {
    const match = /^(\d+):(buyer|seller)$/.exec(String(key || ''));
    return match ? { companyId: Number(match[1]), side: match[2] } : null;
}

/** Filters of the exchange screen. `overrides` come from the URL; a period the screen does not offer falls back. */
export function trafficFilters(today, overrides = {}) {
    const set = Object.fromEntries(Object.entries(overrides).filter(([, v]) => v !== undefined));
    const periods = trafficPeriodOptions(today);
    return {
        period: defaultPeriodKey(today),
        company: '',
        managerId: null,
        measure: 'money',
        ...set,
        ...(set.period && !periods.some((p) => p.value === set.period) ? { period: defaultPeriodKey(today) } : {}),
        options: { periods, managers: MANAGERS, measures: MEASURE_OPTIONS, companies: [{ value: '', label: 'All companies' }] },
    };
}

/** One option per company and side: a company on both sides is listed twice (AC-3), ordered by name. Rows without an integer `companyId` are left out. */
export function companyOptions(rows) {
    // A company-less account (`companyId: null`) cannot be scoped to by the API: it gets no option.
    return rows.filter((row) => Number.isInteger(row.companyId))
        .sort((a, b) => String(a.companyName).localeCompare(String(b.companyName), 'en'))
        .flatMap((row) => String(row.companySides || '').split(',').filter(Boolean)
            .sort((a, b) => (a === 'buyer' ? -1 : 1) - (b === 'buyer' ? -1 : 1))
            .map((side) => ({ value: companyKey(row.companyId, side), label: `${row.companyName} · as a ${side}`, name: row.companyName })));
}

/** The companies of the filter, from the by-company rows of the default period (loss-making ones included). */
export async function loadTrafficCompanies(client, today) {
    const range = resolvePeriod(defaultPeriodKey(today), today);
    try {
        const page = await client.run('by-company', R.exchangeCompaniesRequest(range, { showLossMaking: true }));
        return companyOptions(page.data || []);
    } catch {
        return [];
    }
}

/**
 * Names of countries and device types, through the reference store (`GET /reference/{name}`). A list that cannot be read
 * leaves the fallback labels (the country code, "Other device (n)"; AC-18, AC-19) and is asked for again next time.
 * @param {{ load: Function, list: Function, forgetEmpty: Function }} reference  the reference store
 * @param {(name: string) => Promise<any>} [source]
 */
export async function loadTrafficLabels(reference, source) {
    const names = [REFERENCES.COUNTRIES, REFERENCES.DEVICE_TYPES];
    await reference.load(names, source);
    const labels = { countries: labelMap(reference.list(REFERENCES.COUNTRIES)), devices: labelMap(reference.list(REFERENCES.DEVICE_TYPES)) };
    reference.forgetEmpty(names);
    return labels;
}

const TONE = Object.freeze({ exchange: 'ink', buyer: 'bought', seller: 'sold' });
const PURCHASES = { buyer: 'purchases', seller: 'sales' };

/**
 * What a screen asks for, from the actor and the filters. The exchange sends a company and its side together and an
 * account manager; a buyer or seller sends neither; a company on both sides sends the side it reads.
 * @returns {{ request: object, options?: { as: string } }}
 */
export function trafficCall(actor, range, { measure, company, managerId, side }) {
    if (actor.persona === 'exchange') {
        const picked = parseCompanyKey(company);
        return { request: R.trafficRequest(range, { measure, ...(picked || {}), managerId }) };
    }
    if (actor.persona === 'both') {
        const own = side === 'buyer' ? 'buyer' : 'seller';
        return { request: R.trafficRequest(range, { measure, side: own }), options: { as: own } };
    }
    return { request: R.trafficRequest(range, { measure }) };
}

/** Skeleton of a screen without data: loading, error, forbidden. */
export function trafficSkeleton(today, filters, status) {
    const range = resolveTrafficPeriod(filters.period, today);
    return {
        status: { periodLabel: range.label, ...status },
        periodLabel: range.label,
        empty: false,
        partialNote: '',
        headline: null,
        side: null,
        filters,
    };
}

/**
 * The view model of the traffic cards.
 * @param {object} response  `traffic` response
 * @param {{ actor: object, measure: string, company?: { name: string, side: string } | null, manager?: string | null,
 *   labels: { countries: Map, devices: Map }, filters?: object | null }} context
 */
export function trafficModel(response, { actor, measure, company = null, manager = null, labels, filters = null }) {
    const viewer = actor.persona === 'exchange' ? 'exchange' : 'own';
    const side = response.side;
    const voice = funnelVoice(side, viewer);
    const hasPrevious = Boolean(response.previousPeriod && response.previousPeriod.hasData);
    const periodLabel = rangeText(response.period.from, response.period.to);
    const previousLabel = rangeText(response.previousPeriod.from, response.previousPeriod.to);
    const subject = company ? company.name : undefined;

    const rows = funnelRows(response.funnel, { side, voice, hasPrevious });
    const funnel = {
        rows,
        title: 'Where the traffic goes',
        lead: hasPrevious
            ? `Each step against the one before it. Change against ${previousLabel}.`
            : `Each step against the one before it. Nothing to compare with in ${previousLabel}.`,
        sentence: funnelSentence(rows, { side, voice, hasPrevious, previousLabel, subject }),
        aria: funnelAria('Traffic funnel', rows),
        table: funnelTable(rows),
        tone: TONE[side],
    };
    const view = { measure, side, viewer, periodLabel };
    const heat = heatmapView(response.heatmap, view);
    const heatmap = {
        rows: heat.rows, title: heat.title, lead: heat.lead, aria: heat.aria, minText: heat.minText, maxText: heat.maxText, hasLoss: heat.hasLoss,
        sentence: heat.sentence, table: heat.table, tone: TONE[side],
    };
    const countries = { ...countriesView(response, { ...view, countries: labels.countries }), tone: TONE[side] };
    const devices = { ...devicesView(response, { ...view, devices: labels.devices }), tone: TONE[side] };

    // The empty sentence names what was asked for: the company and its side, a manager, or a side of the own company.
    const empty = response.funnel.every((s) => s.count === 0) && response.total === 0;
    const own = viewer === 'own' && actor.persona === 'both' ? side : null;
    return {
        status: { state: 'ready', periodLabel },
        side,
        periodLabel,
        previousLabel,
        hasPrevious,
        partialNote: partialNote(response.partial, response.previousPeriod),
        headline: viewer === 'exchange' ? trafficHeadline({ periodLabel }, { company, manager }) : null,
        empty,
        emptyText: emptyText({ periodLabel, company: company ? company.name : null, side: company ? company.side : own, manager }),
        funnel,
        heatmap,
        countries,
        devices,
        // Exchange only: a buyer or seller never gets it, whatever the response holds.
        concentration: actor.persona === 'exchange' && response.concentration ? concentrationProps(response.concentration, response.period) : null,
        filters,
    };
}

/** Props of the exchange-only card: the 12 months, the shaded ones, the sentences, and a lead that says it is exchange-wide (AC-4). */
function concentrationProps(concentration, period) {
    const c = concentrationView(concentration, period);
    return {
        title: c.title,
        lead: 'Whole exchange, whatever company or account manager is picked above. Exchange only: never shown in a cabinet.',
        marginRows: c.marginRows, shareRows: c.shareRows, shaded: c.shaded, marginAria: c.marginAria, shareAria: c.shareAria,
        marginSentence: c.marginSentence, shareSentence: c.shareSentence, table: c.table,
    };
}

/** The company options with the picked one added when the list does not have it (an old link, a company without traffic in the default period). */
export function withPicked(options, key) {
    const picked = parseCompanyKey(key);
    if (!picked || options.some((o) => o.value === key)) return options;
    return [...options, { value: key, label: `Company ${picked.companyId} · as a ${picked.side}`, name: `Company ${picked.companyId}` }];
}

/** The headline of the exchange screen for what is picked. */
export function trafficHeadline(model, { company, manager }) {
    if (company) {
        return {
            title: `${company.name} as a ${company.side}`,
            subtitle: `${model.periodLabel}. Net profit we made on its ${PURCHASES[company.side]}; its own cabinet shows the same charts with its ${company.side === 'buyer' ? 'spend' : 'revenue'} instead.`,
        };
    }
    if (manager) {
        return { title: `Traffic of the accounts of ${manager}`, subtitle: `${model.periodLabel}, the companies of this account manager.` };
    }
    return {
        title: 'Traffic of the whole exchange',
        subtitle: `${model.periodLabel}, all companies. Net profit and impressions; buyers and sellers see the same charts for their own side in their cabinets.`,
    };
}

const noLabels = async () => ({ countries: new Map(), devices: new Map() });

/**
 * Loads the cards of the exchange screen (or of a cabinet when `actor` is a buyer, seller or both-sided company).
 * @param {{ client, actor, today: string, filters: object, side?: string, companies?: Array, labels?: () => Promise<{ countries: Map, devices: Map }> }} context
 *   `labels` reads the country and device names (`loadTrafficLabels` on the reference store); without it the fallback labels show
 */
export async function loadTraffic(client, { actor, today, filters, side, companies = [], labels: readLabels = noLabels }) {
    const range = resolveTrafficPeriod(filters.period, today);
    const { request, options } = trafficCall(actor, range, { measure: filters.measure, company: filters.company, managerId: filters.managerId, side });
    const [response, labels] = await Promise.all([client.run(REPORTS.TRAFFIC, request, options), readLabels()]);
    const picked = parseCompanyKey(filters.company);
    const found = picked && companies.find((c) => c.value === filters.company);
    const manager = filters.managerId === null ? null : (MANAGERS.find((m) => m.id === filters.managerId) || {}).name || null;
    return trafficModel(response, {
        actor,
        measure: filters.measure,
        company: picked && actor.persona === 'exchange' ? { name: found ? found.name : `Company ${picked.companyId}`, side: picked.side } : null,
        manager,
        labels,
        filters,
    });
}
