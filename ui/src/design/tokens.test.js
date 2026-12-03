// Redesign AC-1 (tokens equal the spec, no raw colour in components) and AC-34 (AA contrast of text pairs).
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrast, TEXT_PAIRS } from './contrast.js';
import { color, focus, font, tokens } from './tokens.js';

const SRC = resolve(__dirname, '..');
// The redesign's own code: kit component folders and the redesigned screens. The SPA's older components
// (flat .vue files in src/components, DatePicker/, App.vue, legacy views) keep their colours until they are replaced.
const KIT_ROOTS = [
    ...readdirSync(join(SRC, 'components'), { withFileTypes: true })
        .filter((e) => e.isDirectory() && e.name !== 'DatePicker')
        .map((e) => join(SRC, 'components', e.name)),
    join(SRC, 'reports', 'exchange'),
    join(SRC, 'reports', 'cabinet'),
];
const css = readFileSync(join(__dirname, 'tokens.css'), 'utf8');

function vueFiles(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = join(dir, e.name);
        if (e.isDirectory()) return p === __dirname ? [] : vueFiles(p);
        return e.name.endsWith('.vue') ? [p] : [];
    });
}

// A raw colour literal: #rgb, #rrggbb, #rrggbbaa, rgb()/rgba()/hsl()/hsla().
const RAW_COLOUR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\b|\b(?:rgba?|hsla?)\(/gi;

describe('design tokens (redesign AC-1)', () => {
    it('the palette equals the redesign spec', () => {
        expect({
            ground: color.ground,
            surface: color.surface,
            ink: color.ink,
            secondary: color.secondary,
            bought: color.bought,
            boughtTint: color['bought-tint'],
            sold: color.sold,
            soldTint: color['sold-tint'],
            loss: color.loss,
        }).toEqual({
            ground: '#EEF0F4',
            surface: '#FFFFFF',
            ink: '#16182A',
            secondary: '#555B6E',
            bought: '#3B2FE3',
            boughtTint: '#C9C5F8',
            sold: '#E8970C',
            soldTint: '#F6D9A3',
            loss: '#B3261E',
        });
    });

    it('type is Archivo, expanded for headline numbers, tabular figures', () => {
        expect(font.family).toMatch(/^'Archivo'/);
        expect(font['width-wide']).toBe("'wdth' 125");
        expect(font.numeric).toContain('tabular-nums');
    });

    it('has a visible focus ring', () => {
        expect(focus).toEqual({ color: '#3B2FE3', width: '2px', offset: '2px' });
    });

    it('tokens.css declares every token of tokens.js with the same value, and nothing else', () => {
        const declared = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
        const expected = Object.fromEntries(
            Object.entries(tokens).flatMap(([group, values]) => Object.entries(values).map(([k, v]) => [`${group}-${k}`, v])),
        );
        expect(declared).toEqual(expected);
    });

    it('no raw colour in any kit component or redesigned screen', () => {
        const found = KIT_ROOTS.flatMap(vueFiles).flatMap((file) =>
            [...readFileSync(file, 'utf8').matchAll(RAW_COLOUR)].map((m) => `${relative(SRC, file)}: ${m[0]}`),
        );
        expect(found).toEqual([]);
    });
});

describe('contrast (redesign AC-34)', () => {
    it.each(TEXT_PAIRS)('%s text on %s reaches WCAG AA 4.5:1', (fg, bg) => {
        expect(contrast(color[fg], color[bg])).toBeGreaterThanOrEqual(4.5);
    });
});
