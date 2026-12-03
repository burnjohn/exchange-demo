// The names in src/api/contract.js against backend/api/openapi.yaml (redesign spec *Contracts*, What changed spec).
// The first block needs no YAML; the second runs in the ui-tests service (docker compose run --rm ui-tests contract).
// Elsewhere it skips, unless CONTRACT_REQUIRED=1 makes a missing YAML a failure.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import yaml from 'js-yaml';
import { describe, expect, it } from 'vitest';
import * as C from '../../src/api/contract.js';

const YAML = resolve(__dirname, '../../../backend/api/openapi.yaml');
const present = existsSync(YAML);
const required = process.env.CONTRACT_REQUIRED === '1';

describe('contract.js names', () => {
    it('uses the final names of the spec, not the first version of the backend', () => {
        const all = [...Object.values(C.DIMENSIONS), ...Object.values(C.METRICS), ...Object.values(C.FILTERS)];
        for (const gone of ['sold', 'bought', 'sides']) expect(all).not.toContain(gone);
        expect(C.METRICS.SSP_SPEND).toBe('sspSpend');
        expect(C.METRICS.DSP_SPEND).toBe('dspSpend');
        expect(C.DIMENSIONS.COMPANY_SIDES).toBe('companySides');
    });

    it('has week, the week and day dimensions, the filter names and the date groups', () => {
        expect(C.DATE_GROUPS).toEqual({ DAY: 'day', WEEK: 'week', MONTH: 'month' });
        expect(C.DIMENSIONS.DATE_WEEK).toBe('dateWeek');
        expect(C.DIMENSIONS.DATE).toBe('date');
        expect(Object.values(C.FILTERS).sort()).toEqual(['accountManagerId', 'companyId', 'netProfit', 'side']);
    });

    it('a buyer or seller sends no filter: the company comes from the actor', () => {
        expect(C.PERSONA_ALLOWED.buyer.filters).toEqual([]);
        expect(C.PERSONA_ALLOWED.seller.filters).toEqual([]);
    });

    it('a both-sided company may also read its own netBoughtSold, as buyer and as seller', () => {
        for (const persona of ['buyer', 'seller']) {
            expect(C.allowedFor(persona, ['buyer']).metrics).not.toContain(C.METRICS.NET_BOUGHT_SOLD);
            expect(C.allowedFor(persona, ['seller']).metrics).not.toContain(C.METRICS.NET_BOUGHT_SOLD);
            const both = C.allowedFor(persona, ['buyer', 'seller']);
            expect(both.metrics).toEqual([...C.PERSONA_ALLOWED[persona].metrics, C.METRICS.NET_BOUGHT_SOLD]);
            expect(C.withheldFor(persona, ['buyer', 'seller'])).not.toContain(C.METRICS.NET_BOUGHT_SOLD);
            expect(C.withheldFor(persona, [persona])).toContain(C.METRICS.NET_BOUGHT_SOLD);
        }
        expect(C.allowedFor('exchange')).toBeNull();
    });

    it('everything else stays withheld from a both-sided company (profit, margin, the other persona)', () => {
        const withheld = C.withheldFor('buyer', ['buyer', 'seller']);
        for (const key of [C.METRICS.PROFIT, C.METRICS.NET_PROFIT, C.METRICS.MARGIN, C.METRICS.SSP_SPEND, C.DIMENSIONS.COMPANY_ID]) {
            expect(withheld).toContain(key);
        }
    });

    it('What changed: five kinds in list order, previous is the only compare', () => {
        expect(C.REPORTS.COMPANY_CHANGES).toBe('company-changes');
        expect(C.CHANGE_KIND_ORDER).toEqual(['loss', 'stopped', 'dropped', 'new', 'grew']);
        expect(Object.values(C.CHANGE_KINDS).sort()).toEqual([...C.CHANGE_KIND_ORDER].sort());
        expect(C.CHANGES_COMPARE_PREVIOUS).toBe('previous');
    });

    it('Traffic (AC-23, AC-26): the report name, the request fields per persona, the funnel steps, device-types', () => {
        expect(C.REPORTS.TRAFFIC).toBe('traffic');
        expect(C.REFERENCES.DEVICE_TYPES).toBe('device-types');
        expect(C.trafficFieldsFor('exchange')).toEqual(['period', 'measure', 'companyId', 'side', 'managerId']);
        for (const persona of ['buyer', 'seller']) {
            // The company comes from the actor: no companyId, side or managerId, except `side` of a both-sided company.
            expect(C.trafficFieldsFor(persona, [persona])).toEqual(['period', 'measure']);
            expect(C.trafficFieldsFor(persona, ['buyer', 'seller'])).toEqual(['period', 'measure', 'side']);
            for (const forbidden of ['companyId', 'managerId']) {
                expect(C.trafficFieldsFor(persona, ['buyer', 'seller'])).not.toContain(forbidden);
            }
        }
        expect(C.FUNNEL_STEPS.seller).not.toContain('wins');
        expect(C.FUNNEL_STEPS.buyer).toContain('wins');
        expect(C.FUNNEL_STEPS.exchange).toEqual(['requests', 'bids', 'wins', 'impressions', 'clicks']);
        expect(C.TRAFFIC_COUNTRY_ROWS).toBe(8);
    });
});

describe.skipIf(!present && !required)('contract.js against openapi.yaml', () => {
    it('the OpenAPI file is there', () => {
        expect(present, `${YAML} is missing: run this in the ui-tests service`).toBe(true);
    });
    if (!present) return;

    const doc = yaml.load(readFileSync(YAML, 'utf8'));
    const schemas = doc.components.schemas;
    const byCompany = schemas.ByCompanyRequest;

    it('every dimension, metric, filter and date group is in the by-company allow-list', () => {
        expect(schemas.ByCompanyDimension.enum.slice().sort()).toEqual(Object.values(C.DIMENSIONS).sort());
        for (const metric of Object.values(C.METRICS)) expect(schemas.ByCompanyMetric.enum).toContain(metric);
        expect(schemas.ByCompanyFilter.properties.name.enum.slice().sort()).toEqual(Object.values(C.FILTERS).sort());
        expect(byCompany.properties.dateGroup.enum.filter((v) => v !== null).sort()).toEqual(Object.values(C.DATE_GROUPS).sort());
    });

    it('the persona allow-lists only name things the YAML knows', () => {
        for (const allowed of Object.values(C.PERSONA_ALLOWED)) {
            for (const m of allowed.metrics) expect(schemas.ByCompanyMetric.enum).toContain(m);
            for (const d of allowed.dimensions) expect(schemas.ByCompanyDimension.enum).toContain(d);
        }
    });

    it('by-company is a report name; week is in the generic dateGroup', () => {
        expect(doc.components.parameters.ReportName.schema.enum).toContain(C.REPORTS.BY_COMPANY);
        expect(schemas.ReportRequest.properties.dateGroup.enum).toContain('week');
        expect(doc.paths['/reports/by-company']).toBeDefined();
    });

    it('/me tells the sides of the company', () => {
        expect(schemas.Me.properties.company.required).toContain('sides');
        expect(schemas.Me.properties.company.properties.sides.items.enum).toEqual(['buyer', 'seller']);
    });

    it('company-changes: request, kinds, counts and item fields are the ones of the contract', () => {
        const op = doc.paths['/reports/company-changes'].post;
        expect(Object.keys(op.responses).sort()).toEqual(['200', '401', '403', '422']);
        const request = schemas.CompanyChangesRequest;
        expect(Object.keys(request.properties).sort()).toEqual(['compare', 'kind', 'manager', 'period']);
        expect(request.properties.compare.enum).toEqual([C.CHANGES_COMPARE_PREVIOUS]);
        expect(schemas.CompanyChangeKind.enum).toEqual([...C.CHANGE_KIND_ORDER]);
        expect(Object.keys(schemas.CompanyChanges.properties.counts.properties)).toEqual([...C.CHANGE_KIND_ORDER]);
        expect(Object.keys(schemas.CompanyChanges.properties).sort()).toEqual(['counts', 'items', 'previousPeriod']);
        expect(Object.keys(schemas.CompanyChangeItem.properties).sort()).toEqual([
            'bought', 'boughtPrevious', 'companyId', 'firstDealOn', 'kind', 'lastDealOn', 'name', 'netProfit', 'netProfitPrevious',
            'sides', 'sold', 'soldPrevious',
        ]);
    });

    it('traffic: its own concrete path before /reports/{name}, request fields per persona, steps and device-types', () => {
        const paths = Object.keys(doc.paths);
        expect(paths.indexOf('/reports/traffic')).toBeGreaterThanOrEqual(0);
        expect(paths.indexOf('/reports/traffic')).toBeLessThan(paths.indexOf('/reports/{name}'));
        expect(Object.keys(doc.paths['/reports/traffic'].post.responses).sort()).toEqual(['200', '401', '422']);
        const request = schemas.TrafficRequest;
        expect(request.additionalProperties).toBe(false);
        expect(Object.keys(request.properties).sort()).toEqual([...C.trafficFieldsFor('exchange')].sort());
        for (const persona of ['buyer', 'seller']) {
            for (const field of C.trafficFieldsFor(persona, ['buyer', 'seller'])) expect(request.properties).toHaveProperty(field);
        }
        expect(request.properties.measure.enum).toEqual(Object.values(C.TRAFFIC_MEASURES));
        expect(request.properties.side.enum).toEqual(['buyer', 'seller']);
        expect(schemas.Traffic.properties.side.enum.slice().sort()).toEqual(Object.values(C.TRAFFIC_SIDES).sort());
        expect(schemas.TrafficFunnelStep.properties.step.enum).toEqual(C.FUNNEL_STEPS.exchange);
        expect(schemas.Traffic.required).not.toContain('concentration');
        expect(Object.keys(schemas.Traffic.properties).sort()).toEqual([
            'concentration', 'countries', 'devices', 'funnel', 'heatmap', 'other', 'partial', 'period', 'previousPeriod', 'previousTotal',
            'side', 'total',
        ]);
        expect(doc.paths['/reference/{name}'].get.parameters[0].schema.enum).toEqual(expect.arrayContaining(Object.values(C.REFERENCES)));
    });
});
