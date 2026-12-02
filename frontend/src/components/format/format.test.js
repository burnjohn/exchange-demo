import { describe, expect, it } from 'vitest';
import {
    countCompact,
    countFull,
    deltaParts,
    deltaText,
    moneyCents,
    moneyCompact,
    moneyFull,
    moneyTick,
    monthLabel,
    monthRange,
    percent,
} from './index.js';

describe('money', () => {
    it('full: grouped whole dollars, true minus, "—" for missing', () => {
        expect(moneyFull(231400)).toBe('$231,400');
        expect(moneyFull(-600)).toBe('−$600');
        expect(moneyFull(0)).toBe('$0');
        expect(moneyFull(null)).toBe('—');
        expect(moneyFull(undefined)).toBe('—');
    });

    it('compact: thousands with one decimal, as on the canvas', () => {
        expect(moneyCompact(268400)).toBe('$268.4K');
        expect(moneyCompact(1312900)).toBe('$1,312.9K');
        expect(moneyCompact(-600)).toBe('−$600');
        expect(moneyCompact(-0.6e3)).toBe('−$600');
        expect(moneyCompact(-1250)).toBe('−$1.3K');
        expect(moneyCompact(940)).toBe('$940');
        expect(moneyCompact(null)).toBe('—');
    });

    it('signed: "+" and "−", zero unsigned', () => {
        expect(moneyCompact(231400, { signed: true })).toBe('+$231.4K');
        expect(moneyCompact(-190600, { signed: true })).toBe('−$190.6K');
        expect(moneyCompact(0, { signed: true })).toBe('$0');
        expect(moneyFull(167200, { signed: true })).toBe('+$167,200');
    });

    it('cents and ticks', () => {
        expect(moneyCents(2.356)).toBe('$2.36');
        expect(moneyTick(0)).toBe('$0');
        expect(moneyTick(200000)).toBe('$200K');
        expect(moneyTick(80000)).toBe('$80K');
        expect(moneyTick(1500000)).toBe('$1.5M');
    });
});

describe('counts and percent', () => {
    it('compact and full counts', () => {
        expect(countCompact(98_200_000)).toBe('98.2M');
        expect(countCompact(23_700)).toBe('23.7K');
        expect(countCompact(940)).toBe('940');
        expect(countFull(98_200_000)).toBe('98,200,000');
    });

    it('percent with a true minus', () => {
        expect(percent(28.5)).toBe('28.5%');
        expect(percent(-1.2)).toBe('−1.2%');
        expect(percent(null)).toBe('—');
    });
});

describe('dates', () => {
    it('month labels and ranges', () => {
        expect(monthLabel('2026-11')).toBe('Nov 2026');
        expect(monthRange('2026-09', '2026-11')).toBe('Sep–Nov 2026');
        expect(monthRange('2025-12', '2026-02')).toBe('Dec 2025–Feb 2026');
        expect(monthRange('2026-11', '2026-11')).toBe('Nov 2026');
    });
});

describe('delta', () => {
    it('direction by arrow and words', () => {
        expect(deltaParts({ kind: 'up', percent: 6.8, previous: 1 })).toEqual({ arrow: '▲', text: '6.8%', words: 'up 6.8%', tone: 'up' });
        expect(deltaParts({ kind: 'down', percent: -1.2, previous: 1 })).toMatchObject({ arrow: '▼', text: '1.2%', words: 'down 1.2%' });
        expect(deltaText({ kind: 'down', percent: null, points: -0.3, previous: 1 })).toBe('▼ 0.3 pp');
        expect(deltaText({ kind: 'flat', percent: 0, previous: 1 })).toBe('0.0%');
    });

    it('New, Lost and none', () => {
        expect(deltaText({ kind: 'new', percent: null, previous: 0 })).toBe('New');
        expect(deltaText({ kind: 'lost', percent: null, previous: 5 })).toBe('Lost');
        expect(deltaText({ kind: 'none', percent: null, previous: null })).toBe('—');
        expect(deltaText(null)).toBe('—');
    });
});
