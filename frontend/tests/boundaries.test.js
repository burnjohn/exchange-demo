// Storybook spec AC-8: components get data only as props, screens only from the data layer.
//   - nothing under src/components/** or src/reports/** (stories included) imports src/mocks/**, src/api/**
//     (transports and the client; the type-only src/api/contract.js is allowed) or a *.json file;
//   - components (src/components/**) never import src/stores/**: only screens use the data layer.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '..');
const SRC = join(ROOT, 'src');

const IMPORT = /(?:^|[\s;])(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|(?:^|[\s;])import\s+['"]([^'"]+)['"]|require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

export function importsOf(source) {
    return [...source.matchAll(IMPORT)].map((m) => m[1] ?? m[2] ?? m[3] ?? m[4]);
}

function walk(dir) {
    if (!existsSync(dir)) return [];
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return walk(path);
        return /\.(js|mjs|vue)$/.test(entry.name) ? [path] : [];
    });
}

function inside(path, dir) {
    return path === dir || path.startsWith(dir + sep);
}

/** Violations of one file: `file` is absolute, `source` its text. */
export function violations(file, source) {
    const isComponent = inside(file, join(SRC, 'components'));
    const found = [];
    for (const specifier of importsOf(source)) {
        const target = specifier.startsWith('.') ? resolve(dirname(file), specifier) : null;
        const shown = `${relative(ROOT, file)} imports '${specifier}'`;
        if (/\.json($|\?)/.test(specifier)) found.push(`${shown}: JSON data`);
        if (!target) continue;
        if (inside(target, join(SRC, 'mocks'))) found.push(`${shown}: mock data`);
        if (inside(target, join(SRC, 'api')) && !/[\\/]contract(\.js)?$/.test(target)) {
            found.push(`${shown}: API transport or client`);
        }
        if (isComponent && inside(target, join(SRC, 'stores'))) found.push(`${shown}: a store (components take props)`);
    }
    return found;
}

describe('import boundaries (spec AC-8)', () => {
    it('the rule catches each forbidden import', () => {
        const component = join(SRC, 'components', 'X', 'X.vue');
        const screen = join(SRC, 'reports', 'Y', 'Y.stories.js');
        expect(violations(component, "import data from '../../mocks/fixtures/buyer.js';")).toHaveLength(1);
        expect(violations(component, "const t = await import('../../api/mockTransport.js');")).toHaveLength(1);
        expect(violations(component, "import rows from './rows.json';")).toHaveLength(1);
        expect(violations(component, "import { useX } from '../../stores/useX.js';")).toHaveLength(1);
        expect(violations(screen, "import { useX } from '../../stores/useX.js';")).toHaveLength(0);
        expect(violations(component, "import { METRICS } from '../../api/contract.js';")).toHaveLength(0);
        expect(violations(component, "import Bar from '../Bar/Bar.vue';\nimport { expect } from '@storybook/test';")).toHaveLength(0);
    });

    it('src/components and src/reports respect the boundaries', () => {
        const files = [...walk(join(SRC, 'components')), ...walk(join(SRC, 'reports'))];
        expect(files.length, 'no files scanned').toBeGreaterThan(0);
        const found = files.flatMap((file) => violations(file, readFileSync(file, 'utf8')));
        expect(found, found.join('\n')).toEqual([]);
        console.info(`boundaries: ${files.length} files under src/components and src/reports checked`);
    });
});
