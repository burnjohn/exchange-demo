// Traffic helpers (spec 2026-12-03-traffic-charts-v2): AC-9, AC-10, AC-11, AC-14, AC-17, AC-19, and the grid, the
// scale and the sentences the charts print.
import { describe, expect, it } from 'vitest';
import {
    barRows, barsSentence, barsTotal, changeOf, compactCount, concentrationView, countryLabel, deviceLabel, emptyText, formatPercent,
    funnelRows, funnelSentence, funnelTable, funnelVoice, heatmapGrid, heatmapView, labelMap, ofFirst, partialNote, rangeText, shadeGrid,
    stepLabel, stepRate,
} from './traffic.js';

const funnel = (rows) => rows.map(([step, count, previous]) => ({ step, count, previous }));
const FIVE = funnel([['requests', 1000, 1000], ['bids', 170, 160], ['wins', 80, 80], ['impressions', 75, 76], ['clicks', 1, 1]]);
const FOUR = funnel([['requests', 1000, 0], ['bids', 170, 0], ['impressions', 77, 0], ['clicks', 2, 0]]);

describe('AC-9: weighted rates, "—" for a zero denominator', () => {
    it('divides a step by the step before and by the first one', () => {
        expect(stepRate(170, 1000)).toBeCloseTo(17);
        expect(ofFirst(75, 1000)).toBeCloseTo(7.5);
    });

    it('reads null, never 0%, when the step before is 0', () => {
        expect(stepRate(0, 0)).toBeNull();
        expect(stepRate(5, 0)).toBeNull();
        expect(formatPercent(null)).toBe('—');
        expect(formatPercent(0)).toBe('0.0%');
    });

    it('a zero step in the middle gives "—" for the next rate and the whole row reads without an error', () => {
        const rows = funnelRows(funnel([['requests', 100, 100], ['bids', 0, 10], ['wins', 0, 5], ['impressions', 0, 4], ['clicks', 0, 0]]), { side: 'exchange', voice: 'all', hasPrevious: true });
        expect(rows.map((r) => r.rateText)).toEqual(['first step', '0.0%', '—', '—', '—']);
        expect(rows.map((r) => r.ofFirstText)).toEqual(['100%', '0.0%', '0.0%', '0.0%', '0.0%']);
        expect(rows[2].change.text).toBe('—');
    });

    it('prints a small rate with the digits it needs', () => {
        expect(formatPercent(17)).toBe('17.0%');
        expect(formatPercent(0.25)).toBe('0.25%');
        expect(formatPercent(0.019)).toBe('0.019%');
    });

    it('shortens counts', () => {
        expect([7.12e9, 547e6, 1.37e6, 246e3, 980].map(compactCount)).toEqual(['7.12B', '547M', '1.37M', '246K', '980']);
    });
});

describe('AC-8: the steps and their labels per side', () => {
    it('lists the five steps of the exchange and of a buyer, and the four of a seller', () => {
        const rows = (data, side, voice) => funnelRows(data, { side, voice, hasPrevious: true }).map((r) => r.label);
        expect(rows(FIVE, 'exchange', 'all')).toEqual(['Requests', 'Bids', 'Wins', 'Impressions', 'Clicks']);
        expect(rows(FIVE, 'buyer', 'company')).toEqual(['Bid requests sent to it', 'Its bids', 'Wins', 'Impressions', 'Clicks']);
        expect(rows(FIVE, 'buyer', 'own')).toEqual(['Bid requests sent to you', 'Your bids', 'Wins', 'Impressions', 'Clicks']);
        expect(rows(FOUR, 'seller', 'company')).toEqual(['Requests from it', 'Bids it received', 'Impressions', 'Clicks']);
        expect(rows(FOUR, 'seller', 'own')).toEqual(['Requests you sent', 'Bids you received', 'Impressions', 'Clicks']);
        expect(stepLabel('wins', 'seller', 'own')).toBe('wins');
    });

    it('the voice follows the response side and who asks', () => {
        expect(funnelVoice('exchange', 'exchange')).toBe('all');
        expect(funnelVoice('buyer', 'exchange')).toBe('company');
        expect(funnelVoice('seller', 'seller')).toBe('own');
    });

    it('the first step reads "first step", bars are the rate against the step before, at least a sliver', () => {
        const rows = funnelRows(FIVE, { side: 'exchange', voice: 'all', hasPrevious: true });
        expect(rows[0]).toMatchObject({ rateText: 'first step', ofFirstText: '100%', width: 100 });
        expect(rows[1].width).toBeCloseTo(17);
        expect(rows[4].width).toBe(1.5);
        expect(funnelTable(rows).rows[0]).toEqual(['Requests', '1K', 'first step', '100%', '']);
    });
});

describe('AC-10: change in pp, "New", the loss colour', () => {
    it('is the difference of two rates in pp, with an arrow, and red only for a drop of more than 1 pp', () => {
        expect(changeOf(0.4)).toMatchObject({ kind: 'up', text: '▲ 0.4 pp', bad: false });
        expect(changeOf(-1.2)).toMatchObject({ kind: 'down', text: '▼ 1.2 pp', bad: true });
        expect(changeOf(-1)).toMatchObject({ kind: 'down', text: '▼ 1.0 pp', bad: false });
        expect(changeOf(0.01)).toMatchObject({ kind: 'up', text: '▲ 0.01 pp' });
        expect(changeOf(0)).toMatchObject({ kind: 'flat', text: '0.0 pp', bad: false });
        expect(changeOf(null)).toMatchObject({ kind: 'none', text: '—' });
    });

    it('reads "New" for every step when the previous period has no traffic', () => {
        const rows = funnelRows(FOUR, { side: 'seller', voice: 'own', hasPrevious: false });
        expect(rows.map((r) => r.change.text)).toEqual(['New', 'New', 'New', 'New']);
    });

    it('compares the rate of each step with the same step of the previous period', () => {
        const rows = funnelRows(FIVE, { side: 'exchange', voice: 'all', hasPrevious: true });
        expect(rows[1].previousRate).toBeCloseTo(16);
        expect(rows[1].change.pp).toBeCloseTo(1);
        expect(rows[0].change.kind).toBe('first');
    });
});

describe('AC-11: one sentence per side', () => {
    const exchange = () => funnelRows(funnel([['requests', 7120, 6780], ['bids', 1210, 1126], ['wins', 582, 555], ['impressions', 547, 520], ['clicks', 1, 1]]), { side: 'exchange', voice: 'all', hasPrevious: true });

    it('exchange: the step whose rate moved most, in pp', () => {
        const sentence = funnelSentence(exchange(), { side: 'exchange', voice: 'all', hasPrevious: true, previousLabel: 'Jun–Aug 2026' });
        expect(sentence).toMatch(/^Win rate 48\.1%/);
        expect(sentence).toContain('is the step that moved most against Jun–Aug 2026.');
    });

    it('exchange without a previous period only states the fill', () => {
        const rows = funnelRows(FIVE, { side: 'exchange', voice: 'all', hasPrevious: false });
        expect(funnelSentence(rows, { side: 'exchange', voice: 'all', hasPrevious: false, previousLabel: 'x' })).toBe('Of every 100 requests, about 8 become a paid impression.');
    });

    it('buyer: win rate and render rate, with their change', () => {
        const rows = funnelRows(FIVE, { side: 'buyer', voice: 'own', hasPrevious: true });
        const text = funnelSentence(rows, { side: 'buyer', voice: 'own', hasPrevious: true, previousLabel: 'x' });
        expect(text).toMatch(/^You win 47\.1% of your bids \(▼ 2\.9 pp\) and 93\.8% of the wins become an impression/);
        const company = funnelSentence(rows, { side: 'buyer', voice: 'company', hasPrevious: true, previousLabel: 'x', subject: 'Apex Demand' });
        expect(company).toMatch(/^Apex Demand wins 47\.1% of its bids/);
    });

    it('seller: the fill rate in words, no wins anywhere', () => {
        const rows = funnelRows(FOUR, { side: 'seller', voice: 'own', hasPrevious: false });
        expect(funnelSentence(rows, { side: 'seller', voice: 'own', hasPrevious: false, previousLabel: 'x' }))
            .toBe('Fill rate 7.7%: of every 100 requests you send, about 8 become a paid impression.');
        expect(JSON.stringify(rows)).not.toContain('wins');
    });

    it('seller with a previous period adds the change of the fill rate', () => {
        const data = funnel([['requests', 1000, 1000], ['bids', 170, 150], ['impressions', 77, 60], ['clicks', 2, 1]]);
        const rows = funnelRows(data, { side: 'seller', voice: 'company', hasPrevious: true });
        expect(funnelSentence(rows, { side: 'seller', voice: 'company', hasPrevious: true, previousLabel: 'x', subject: 'StreamNest TV' }))
            .toBe('Fill rate 7.7% (▲ 1.7 pp): of every 100 requests StreamNest TV sends, about 8 become a paid impression.');
    });

    it('says so when there is nothing to divide by', () => {
        const rows = funnelRows(funnel([['requests', 0, 0], ['bids', 0, 0], ['impressions', 0, 0], ['clicks', 0, 0]]), { side: 'seller', voice: 'own', hasPrevious: false });
        expect(funnelSentence(rows, { side: 'seller', voice: 'own', hasPrevious: false, previousLabel: 'x' })).toBe('No requests in this period, so there is no fill rate.');
    });
});

describe('AC-13: the grid divides by the number of that weekday', () => {
    const values = Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, h) => (d + 1) * 100 + h));

    it('30 days: five Mondays and Tuesdays, four of the rest', () => {
        const grid = heatmapGrid({ values, daysPerWeekday: [5, 5, 4, 4, 4, 4, 4] });
        expect(grid[0].cells[0].value).toBe(100 / 5);
        expect(grid[6].cells[3].value).toBe(703 / 4);
    });

    it('5 days: a weekday the period does not contain is empty, not 0', () => {
        const grid = heatmapGrid({ values, daysPerWeekday: [1, 1, 1, 1, 1, 0, 0] });
        expect(grid[5]).toMatchObject({ empty: true, days: 0 });
        expect(grid[5].cells.every((c) => c.value === null)).toBe(true);
        const view = heatmapView({ values, daysPerWeekday: [1, 1, 1, 1, 1, 0, 0] }, { measure: 'impressions', side: 'exchange', viewer: 'exchange', periodLabel: 'Nov 2–6' });
        expect(view.rows[5].emptyText).toBe('No Saturday in this period.');
        expect(view.sentence).toContain('The period has no Saturday or Sunday, so those rows are empty.');
    });
});

describe('AC-14: one hue, the loss cell, min and max', () => {
    const grid = (cells) => Array.from({ length: 7 }, (_, d) => ({ day: d, name: `d${d}`, short: `d${d}`, days: 1, empty: false, cells: cells[d].map((value, hour) => ({ day: d, hour, value })) }));
    const flat = (v) => Array.from({ length: 24 }, () => v);

    it('shades from 8 to 95 and names the extremes', () => {
        const rows = [flat(10), flat(20), flat(30), flat(40), flat(50), flat(60), flat(70)];
        const out = shadeGrid(grid(rows));
        expect(out.min).toBe(10);
        expect(out.max).toBe(70);
        expect(out.rows[0].cells[0].level).toBe(8);
        expect(out.rows[6].cells[0].level).toBe(95);
        expect(out.hasLoss).toBe(false);
    });

    it('a cell below 0 is the loss colour, and the others keep the hue from 0 up', () => {
        const rows = [flat(10), flat(20), flat(30), flat(40), flat(50), flat(60), [...flat(70).slice(0, 5), -120, ...flat(70).slice(6)]];
        const out = shadeGrid(grid(rows));
        expect(out.rows[6].cells[5]).toMatchObject({ loss: true, level: 95 });
        expect(out.rows[0].cells[0]).toMatchObject({ loss: false, level: 8 });
        expect(out.min).toBe(-120);
        expect(out.hasLoss).toBe(true);
    });

    it('the readout of a loss cell says "Loss"; the others read the measure per day (AC-15)', () => {
        const values = Array.from({ length: 7 }, () => flat(0));
        values[6][5] = -120;
        values[3][21] = 221;
        const view = heatmapView({ values, daysPerWeekday: [1, 1, 1, 1, 1, 1, 1] }, { measure: 'money', side: 'seller', viewer: 'exchange', periodLabel: 'Sep–Nov 2026' });
        expect(view.rows[6].cells[5].label).toBe('Sunday, 05:00–06:00: Loss: −$120 net profit per day');
        expect(view.rows[3].cells[21].label).toBe('Thursday, 21:00–22:00: $221 net profit per day');
        expect(view.lead).toBe('Average per day of each weekday, Sep–Nov 2026. Hours in UTC.');
        expect(view.sentence).toContain('Peak: Thursday 21:00–22:00, $221 per day.');
        expect(view.sentence).toContain('Weakest: Sunday 05:00, −$120 per day.');
        expect(view.minText).toBe('−$120');
        expect(view.maxText).toBe('$221');
    });

    it('names the money by who looks at it', () => {
        const values = Array.from({ length: 7 }, () => flat(1));
        const of = (opts) => heatmapView({ values, daysPerWeekday: [1, 1, 1, 1, 1, 1, 1] }, { periodLabel: 'x', ...opts });
        expect(of({ measure: 'money', side: 'buyer', viewer: 'own' }).title).toBe('Your spend by hour and weekday');
        expect(of({ measure: 'money', side: 'seller', viewer: 'own' }).title).toBe('Your revenue by hour and weekday');
        expect(of({ measure: 'impressions', side: 'seller', viewer: 'own' }).title).toBe('Impressions by hour and weekday');
        expect(of({ measure: 'money', side: 'exchange', viewer: 'exchange' }).title).toBe('Net profit by hour and weekday');
    });
});

describe('AC-16, AC-17: ranked bars, shares and "Other"', () => {
    const list = [{ code: 'USA', value: 600, previous: 500 }, { code: 'GBR', value: 300, previous: 400 }, { code: 'DEU', value: 0, previous: 0 }];
    const options = { total: 1000, previousTotal: 1000, measure: 'impressions', labelOf: (c) => c };

    it('shares are Σ row ÷ Σ total, the change is in pp of share, "New" when it had none', () => {
        const rows = barRows([...list.slice(0, 2), { code: 'FRA', value: 100, previous: 0 }], options);
        expect(rows.map((r) => r.shareText)).toEqual(['60.0%', '30.0%', '10.0%']);
        expect(rows[0].change.text).toBe('▲ 10.0 pp');
        expect(rows[1].change).toMatchObject({ kind: 'down', bad: true });
        expect(rows[2].change.text).toBe('New');
        expect(rows[0].width).toBe(100);
        expect(rows[1].width).toBe(50);
    });

    it('adds "Other (N countries)" last, muted, and the lead states the total the bars add up to', () => {
        const rows = barRows(list.slice(0, 2), { ...options, total: 1000, other: { count: 3, value: 100, previous: 100 } });
        expect(rows[2]).toMatchObject({ label: 'Other (3 countries)', muted: true, shareText: '10.0%' });
        expect(rows.reduce((s, r) => s + r.value, 0)).toBe(1000);
        expect(barsTotal(268400, 'money')).toBe('Bars add up to $268.4K');
        expect(barsTotal(547e6, 'impressions')).toBe('Bars add up to 547M impressions');
    });

    it('a new seller has no previous period: every row says "New"; a zero total gives "—" shares', () => {
        const rows = barRows([{ code: 'GBR', value: 584, previous: 0 }], { ...options, total: 1000, previousTotal: 0 });
        expect(rows[0].change.text).toBe('New');
        expect(barRows([{ code: 'GBR', value: 0, previous: 0 }], { ...options, total: 0, previousTotal: 0 })[0].shareText).toBe('—');
    });

    it('one sentence names the largest row', () => {
        const rows = barRows(list.slice(0, 2), options);
        expect(barsSentence(rows, 'impressions')).toBe('USA carries 60.0% of impressions (▲ 10.0 pp).');
    });
});

describe('AC-18, AC-19: labels and their fallbacks', () => {
    it('devices read from the reference list, an unknown code reads "Other device (<code>)"', () => {
        const names = labelMap([{ code: 3, name: 'Connected TV' }, { code: 4, name: 'Phone' }]);
        expect(deviceLabel(3, names)).toBe('Connected TV');
        expect(deviceLabel(9, names)).toBe('Other device (9)');
        expect(deviceLabel(3, labelMap([]))).toBe('Other device (3)');
    });

    it('countries read from the list, an unknown code reads as the code itself; a page of the list works too', () => {
        const names = labelMap({ data: [{ code: 'USA', name: 'United States' }] });
        expect(countryLabel('USA', names)).toBe('United States');
        expect(countryLabel('ZZZ', names)).toBe('ZZZ');
        expect(countryLabel('USA', undefined)).toBe('USA');
    });
});

describe('AC-20, AC-22: margin and concentration', () => {
    const months = Array.from({ length: 12 }, (_, i) => {
        const m = ((11 + i) % 12) + 1;
        return { month: `${i < 1 ? 2025 : 2026}-${String(m).padStart(2, '0')}`, margin: 28 + (i % 3) * 0.5, top5BuyerShare: 68 + i * 0.5, top5SellerShare: 50 + i * 0.1 };
    });
    const view = concentrationView(
        { months, top5BuyersMonth: '2026-11', top5Buyers: ['A', 'B', 'C', 'D', 'E'].map((name, i) => ({ companyId: i + 1, name })) },
        { from: '2026-09-01', to: '2026-11-30' },
    );

    it('has the 12 months, shades the selected ones and names the range', () => {
        expect(view.marginRows).toHaveLength(13);
        expect(view.shareRows[0]).toEqual(['date', 'Buyers, of bought from us', 'Sellers, of sold to us']);
        expect(view.shaded).toEqual(['Sep 2026', 'Oct 2026', 'Nov 2026']);
        expect(view.title).toBe('Margin and concentration, Dec 2025 – Nov 2026');
    });

    it('names the 5 largest buyers of the last full month and how the share moved', () => {
        expect(view.shareSentence).toBe('In Nov 2026 the 5 largest buyers brought 73.5% of what buyers bought from us (A, B, C, D, E), up from 68.0% in Dec 2025. The 5 largest sellers: 51.1%.');
        expect(view.marginSentence).toMatch(/^Margin held between 28\.0% and 29\.0%/);
    });

    const period = { from: '2026-09-01', to: '2026-11-30' };

    it('fewer than 5 named, share below 100: still the 5 largest, the rest are accounts without a company', () => {
        const few = concentrationView({ months, top5BuyersMonth: '2026-11', top5Buyers: [{ companyId: 1, name: 'A' }, { companyId: 2, name: 'B' }] }, period);
        expect(few.shareSentence).toContain('the 5 largest buyers brought 73.5% of what buyers bought from us (A, B and 3 accounts without a company), up');
        const one = concentrationView({ months, top5BuyersMonth: '2026-11', top5Buyers: ['A', 'B', 'C', 'D'].map((name, i) => ({ companyId: i + 1, name })) }, period);
        expect(one.shareSentence).toContain('(A, B, C, D and 1 account without a company)');
    });

    it('share of 100 keeps the count of the named buyers', () => {
        const all = months.map((m) => ({ ...m, top5BuyerShare: 100 }));
        const view100 = concentrationView({ months: all, top5BuyersMonth: '2026-11', top5Buyers: [{ companyId: 1, name: 'A' }, { companyId: 2, name: 'B' }] }, period);
        expect(view100.shareSentence).toContain('the 2 largest buyers brought 100.0% of what buyers bought from us (A, B), unchanged');
    });
});

describe('AC-24: the words of the states', () => {
    it('names the days of a partial month and what the changes compare with', () => {
        expect(partialNote({ from: '2026-12-01', to: '2026-12-03', days: 3 }, { from: '2026-11-01', to: '2026-11-03' }))
            .toBe('Dec so far: Dec 1–3. Changes compare the same 3 days of the previous period (Nov 1–3).');
        expect(partialNote(null, { from: '', to: '' })).toBe('');
    });

    it('empty reads with the company and side', () => {
        expect(emptyText({ periodLabel: 'Sep–Nov 2026', company: 'StreamNest TV', side: 'buyer' })).toBe('No traffic in Sep–Nov 2026 for StreamNest TV as a buyer.');
        expect(emptyText({ periodLabel: 'Sep–Nov 2026' })).toBe('No traffic in Sep–Nov 2026.');
        expect(emptyText({ periodLabel: 'Sep–Nov 2026', side: 'seller' })).toBe('No traffic in Sep–Nov 2026 as a seller.');
    });

    it('a range of whole months is a month range, days are days', () => {
        expect(rangeText('2026-06-01', '2026-08-31')).toBe('Jun–Aug 2026');
        expect(rangeText('2026-11-28', '2026-12-02')).toBe('Nov 28 – Dec 2');
    });
});
