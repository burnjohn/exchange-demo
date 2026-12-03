// Spec AC-9: every fixture is valid against POST /reports/{name} in OpenAPI v1: its report name is in the
// `ReportName` enum, its request validates against `ReportRequest` (and, narrower, `ByCompanyRequest`), its
// response against `ReportPage`. A `company-changes` fixture validates against its own concrete path:
// `CompanyChangesRequest` and `CompanyChanges`.
// Runs in the ui-tests service (the only one that mounts backend/api/openapi.yaml):
//   docker compose run --rm ui-tests contract
// Elsewhere it skips, unless CONTRACT_REQUIRED=1 (verify.sh sets it) makes a missing YAML a failure.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import yaml from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { FIXTURES, fixture } from '../../src/mocks/fixtures/index.js';

const YAML = resolve(__dirname, '../../../backend/api/openapi.yaml');
const required = process.env.CONTRACT_REQUIRED === '1';
const present = existsSync(YAML);

/** OpenAPI 3.0 → JSON Schema: `nullable: true` becomes a `null` type (and a `null` enum member). */
export function toJsonSchema(node) {
    if (Array.isArray(node)) return node.map(toJsonSchema);
    if (!node || typeof node !== 'object') return node;
    const out = {};
    for (const [key, value] of Object.entries(node)) if (key !== 'nullable') out[key] = toJsonSchema(value);
    if (node.nullable === true) {
        if (typeof out.type === 'string') out.type = [out.type, 'null'];
        if (Array.isArray(out.enum) && !out.enum.includes(null)) out.enum = [...out.enum, null];
    }
    return out;
}

function contract() {
    const doc = yaml.load(readFileSync(YAML, 'utf8'));
    const ajv = new Ajv({ strict: false, allErrors: true });
    addFormats(ajv);
    ajv.addSchema(toJsonSchema(doc), 'openapi.yaml');
    return {
        reportNames: doc.components.parameters.ReportName.schema.enum,
        request: ajv.getSchema('openapi.yaml#/components/schemas/ReportRequest'),
        byCompanyRequest: ajv.getSchema('openapi.yaml#/components/schemas/ByCompanyRequest'),
        page: ajv.getSchema('openapi.yaml#/components/schemas/ReportPage'),
        changesRequest: ajv.getSchema('openapi.yaml#/components/schemas/CompanyChangesRequest'),
        changes: ajv.getSchema('openapi.yaml#/components/schemas/CompanyChanges'),
        trafficRequest: ajv.getSchema('openapi.yaml#/components/schemas/TrafficRequest'),
        traffic: ajv.getSchema('openapi.yaml#/components/schemas/Traffic'),
        referenceNames: doc.paths['/reference/{name}'].get.parameters[0].schema.enum,
        ajv,
    };
}

const errorsOf = (validate, value) => (validate(value) ? [] : validate.errors.map((e) => `${e.instancePath || '/'} ${e.message}`));

describe.skipIf(!present && !required)('fixtures against openapi.yaml (spec AC-9)', () => {
    it('the OpenAPI file is there', () => {
        expect(present, `${YAML} is missing: run this in the ui-tests service`).toBe(true);
    });

    if (!present) return;
    const api = contract();

    it('there are fixtures to check', () => {
        expect(FIXTURES.length).toBeGreaterThan(0);
        console.info(`contract: ${FIXTURES.length} fixtures checked against ${YAML.split('/').slice(-3).join('/')}`);
    });

    for (const f of FIXTURES.filter((x) => x.report === 'by-company')) {
        it(`${f.file}: report name, request and response`, () => {
            expect(api.reportNames).toContain(f.report);
            expect(errorsOf(api.request, f.request), 'ReportRequest').toEqual([]);
            expect(errorsOf(api.byCompanyRequest, f.request), 'ByCompanyRequest').toEqual([]);
            expect(errorsOf(api.page, f.response), 'ReportPage').toEqual([]);
            for (const row of f.response.data) {
                for (const [key, value] of Object.entries(row)) {
                    expect(value === null || ['string', 'number'].includes(typeof value), `${key} is a counter, a name or null`).toBe(true);
                }
            }
        });
    }

    it('there are company-changes fixtures', () => {
        expect(FIXTURES.filter((x) => x.report === 'company-changes').length).toBeGreaterThan(0);
    });

    for (const f of FIXTURES.filter((x) => x.report === 'company-changes')) {
        it(`${f.file}: company-changes request and response`, () => {
            expect(f.actor.persona, 'exchange only').toBe('exchange');
            expect(errorsOf(api.changesRequest, f.request), 'CompanyChangesRequest').toEqual([]);
            expect(errorsOf(api.changes, f.response), 'CompanyChanges').toEqual([]);
        });
    }

    it('there are traffic fixtures and a device-types list', () => {
        expect(FIXTURES.filter((x) => x.report === 'traffic').length).toBeGreaterThan(0);
        expect(FIXTURES.filter((x) => x.report === 'reference/device-types')).toHaveLength(1);
    });

    for (const f of FIXTURES.filter((x) => x.report === 'traffic')) {
        it(`${f.file}: traffic request and response; no concentration key outside the exchange`, () => {
            expect(errorsOf(api.trafficRequest, f.request), 'TrafficRequest').toEqual([]);
            expect(errorsOf(api.traffic, f.response), 'Traffic').toEqual([]);
            if (f.actor.persona !== 'exchange') expect(Object.keys(f.response)).not.toContain('concentration');
        });
    }

    for (const f of FIXTURES.filter((x) => x.report.startsWith('reference/'))) {
        it(`${f.file}: a reference list of {code, name}`, () => {
            expect(api.referenceNames).toContain(f.report.slice('reference/'.length));
            expect(Array.isArray(f.response)).toBe(true);
            for (const item of f.response) {
                expect(Object.keys(item).sort()).toEqual(['code', 'name']);
                expect(Number.isInteger(item.code) && typeof item.name === 'string').toBe(true);
            }
        });
    }

    it('a broken traffic fixture fails: extra request field, wrong measure, missing key, wrong shape', () => {
        const f = FIXTURES.find((x) => x.report === 'traffic' && x.actor.persona === 'exchange');
        expect(errorsOf(api.trafficRequest, { ...f.request, filters: [] })).not.toEqual([]);
        expect(errorsOf(api.trafficRequest, { ...f.request, measure: 'profit' })).not.toEqual([]);
        expect(errorsOf(api.trafficRequest, { ...f.request, side: 'both' })).not.toEqual([]);
        expect(errorsOf(api.trafficRequest, { measure: 'money' })).not.toEqual([]);
        const { previousTotal, ...without } = f.response;
        expect(previousTotal).toBeDefined();
        expect(errorsOf(api.traffic, without)).not.toEqual([]);
        expect(errorsOf(api.traffic, { ...f.response, devices: [{ code: 'tv', value: 1, previous: 0 }] })).not.toEqual([]);
        expect(errorsOf(api.traffic, { ...f.response, concentration: null })).not.toEqual([]);
        expect(errorsOf(api.traffic, { ...f.response, funnel: [{ step: 'views', count: 1, previous: 0 }] })).not.toEqual([]);
        expect(errorsOf(api.traffic, { ...f.response, partial: null, other: null })).toEqual([]);
    });

    it('a broken fixture fails: unknown request field, wrong dateGroup, missing envelope field, unknown report', () => {
        const f = fixture('exchange-totals');
        expect(errorsOf(api.request, { ...f.request, week: true })).not.toEqual([]);
        expect(errorsOf(api.request, { ...f.request, dateGroup: 'week' })).toEqual([]);
        expect(errorsOf(api.request, { ...f.request, dateGroup: 'decade' })).not.toEqual([]);
        expect(errorsOf(api.byCompanyRequest, { ...f.request, dateGroup: 'week' })).toEqual([]);
        expect(errorsOf(api.byCompanyRequest, { ...f.request, dateGroup: 'year' })).not.toEqual([]);
        expect(errorsOf(api.byCompanyRequest, { ...f.request, dimensions: ['sides'] })).not.toEqual([]);
        expect(errorsOf(api.byCompanyRequest, { ...f.request, metrics: ['sold'] })).not.toEqual([]);
        expect(errorsOf(api.byCompanyRequest, { ...f.request, filters: [{ name: 'profit', operator: '>', value: 0 }] })).not.toEqual([]);        expect(errorsOf(api.request, { ...f.request, dateFrom: '01.09.2026' })).not.toEqual([]);
        const { total, ...noTotal } = f.response;
        expect(total).toBeDefined();
        expect(errorsOf(api.page, noTotal)).not.toEqual([]);
        expect(errorsOf(api.page, { ...f.response, data: {} })).not.toEqual([]);
        expect(api.reportNames).not.toContain('by-companies');
    });

    it('nullable fields accept null after the OpenAPI → JSON Schema conversion', () => {
        const f = fixture('exchange-totals');
        expect(errorsOf(api.request, { ...f.request, dateGroup: null, orderField: null, dateFromComparison: null })).toEqual([]);
    });
});
