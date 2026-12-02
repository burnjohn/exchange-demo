// Storybook spec AC-7: for every redesign AC listed under *Traceability* in the Storybook spec, at least one
// story's name carries that id (` · AC-8` at the end of the name). Reads the spec and the static build's
// storybook-static/index.json.
//
// TRACE_STRICT=1 fails on a missing id (and on a missing spec or build); otherwise (report mode) it prints the
// missing ids and passes. The spec lives outside frontend/: the frontend container does not mount it, the
// ui-tests container does (`docker compose run --rm ui-tests trace`), so verify.sh runs it there.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '..');
const SPEC = resolve(ROOT, process.env.TRACE_SPEC ?? '../docs/specs/2026-12-02-report-ui-storybook.md');
const INDEX = resolve(ROOT, 'storybook-static/index.json');
const STRICT = process.env.TRACE_STRICT === '1';

/** Ids from the first paragraph under `## Traceability`: "AC-1 to AC-12, AC-14 to AC-27, AC-29, …". */
export function requiredIds(spec) {
    const section = spec.split(/^## Traceability\s*$/m)[1];
    if (!section) throw new Error('no "## Traceability" section in the spec');
    // After the colon: "…Storybook must demonstrate (AC-7): AC-1 to AC-12, …" (the first AC-7 is this spec's own).
    const paragraph = section.trim().split(/\n\s*\n/)[0].split(/:\s/).slice(1).join(': ');
    const ids = [];
    for (const [, from, to] of paragraph.matchAll(/AC-(\d+)(?:\s+to\s+AC-(\d+))?/g)) {
        for (let n = Number(from); n <= Number(to ?? from); n += 1) ids.push(`AC-${n}`);
    }
    return [...new Set(ids)];
}

/** Whether a story name carries the id; `AC-1` does not match `AC-10`. */
export function carries(name, id) {
    return new RegExp(`(?<![\\w-])${id}(?!\\d)`).test(name);
}

describe('traceability (spec AC-7)', () => {
    it('parses ranges and matches ids on a word boundary', () => {
        expect(requiredIds('## Traceability\n\ncriteria (AC-99): AC-1 to AC-3, AC-7,\nAC-10 (on mock data).\n\nVerified later: AC-13')).toEqual([
            'AC-1',
            'AC-2',
            'AC-3',
            'AC-7',
            'AC-10',
        ]);
        expect(carries('Empty · AC-1', 'AC-1')).toBe(true);
        expect(carries('Empty · AC-10', 'AC-1')).toBe(false);
        expect(carries('Hover · AC-8, AC-12', 'AC-12')).toBe(true);
    });

    it('every traced redesign AC has a story', (ctx) => {
        const missingInput = [SPEC, INDEX].filter((path) => !existsSync(path));
        if (missingInput.length > 0) {
            const message = `traceability: cannot read ${missingInput.join(', ')}`;
            if (STRICT) throw new Error(message);
            console.warn(`${message} (report mode: skipped)`);
            ctx.skip();
        }

        const ids = requiredIds(readFileSync(SPEC, 'utf8'));
        expect(ids.length, 'no ids parsed from the Traceability section').toBeGreaterThan(0);
        const names = Object.values(JSON.parse(readFileSync(INDEX, 'utf8')).entries)
            .filter((entry) => entry.type === 'story')
            .map((entry) => entry.name);
        const missing = ids.filter((id) => !names.some((name) => carries(name, id)));

        console.info(
            `traceability: ${ids.length - missing.length}/${ids.length} redesign ACs have a story (${names.length} stories)` +
                (missing.length ? `; missing: ${missing.join(', ')}` : ''),
        );
        if (STRICT) expect(missing, `redesign ACs without a story: ${missing.join(', ')}`).toEqual([]);
    });
});
