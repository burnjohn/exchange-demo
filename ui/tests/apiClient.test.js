import { beforeEach, describe, expect, it } from 'vitest';
import { http } from '../src/api/http';
import { exportReport, getMe, runReport } from '../src/api';
import { setActor } from '../src/api/actor';

const calls = [];
http.defaults.adapter = async (config) => {
    calls.push(config);
    return { data: { data: [] }, status: 200, statusText: 'OK', headers: {}, config };
};

describe('API client', () => {
    beforeEach(() => { calls.length = 0; setActor({ persona: 'exchange', companyId: null }); });

    it('posts reports under /api/v1 with the persona header', async () => {
        await runReport('financial-overview', { dateFrom: '2026-01-01', dateTo: '2026-01-31', dimensions: [], metrics: [] });
        expect(calls[0].baseURL + calls[0].url).toBe('/api/v1/reports/financial-overview');
        expect(calls[0].headers.get('X-Persona')).toBe('exchange');
        expect(calls[0].headers.get('X-Company-Id')).toBeFalsy();
    });

    it('sends the company id for buyer and seller only', async () => {
        setActor({ persona: 'buyer', companyId: 7 });
        await getMe();
        expect(calls[0].headers.get('X-Persona')).toBe('buyer');
        expect(calls[0].headers.get('X-Company-Id')).toBe('7');
        setActor({ persona: 'exchange', companyId: 7 });
        await getMe();
        expect(calls[1].headers.get('X-Company-Id')).toBeFalsy();
    });

    it('exports with the same body plus the format', async () => {
        const request = { dateFrom: '2026-01-01', dateTo: '2026-01-31', dimensions: ['dateMonth'], metrics: ['sspSpend'] };
        await exportReport('arpc', request, 'csv');
        expect(calls[0].url).toBe('/reports/arpc/export');
        expect(JSON.parse(calls[0].data)).toEqual({ ...request, format: 'csv' });
    });
});
