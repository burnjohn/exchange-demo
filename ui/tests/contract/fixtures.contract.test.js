// Spec AC-9: every fixture is valid against POST /reports/{name} in OpenAPI v1: its report name is in the
// `ReportName` enum, its request validates against `ReportRequest`, its response against `ReportPage`.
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
        page: ajv.getSchema('openapi.yaml#/components/schemas/ReportPage'),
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

    for (const f of FIXTURES) {
        it(`${f.file}: report name, request and response`, () => {
            expect(api.reportNames).toContain(f.report);
            expect(errorsOf(api.request, f.request), 'ReportRequest').toEqual([]);
            expect(errorsOf(api.page, f.response), 'ReportPage').toEqual([]);
            for (const row of f.response.data) {
                for (const [key, value] of Object.entries(row)) {
                    expect(value === null || ['string', 'number'].includes(typeof value), `${key} is a counter, a name or null`).toBe(true);
                }
            }
        });
    }

    it('a broken fixture fails: unknown request field, wrong dateGroup, missing envelope field, unknown report', () => {
        const f = fixture('exchange-totals');
        expect(errorsOf(api.request, { ...f.request, week: true })).not.toEqual([]);
        expect(errorsOf(api.request, { ...f.request, dateGroup: 'week' })).not.toEqual([]);
        expect(errorsOf(api.request, { ...f.request, dateFrom: '01.09.2026' })).not.toEqual([]);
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
