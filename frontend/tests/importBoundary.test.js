import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SRC = join(__dirname, '..', 'src');

function files(dir) {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? files(path) : [path];
    }).filter((path) => /\.(js|vue|ts)$/.test(path));
}

const outsideApi = files(SRC).filter((path) => !relative(SRC, path).startsWith(`api${sep}`) && !path.endsWith('.test.js'));

describe('AC16: the HTTP client lives only in src/api', () => {
    it('finds source files to check', () => {
        expect(outsideApi.length).toBeGreaterThan(10);
    });

    it.each(outsideApi.map((path) => [relative(SRC, path), path]))('%s does not import axios', (_name, path) => {
        const source = readFileSync(path, 'utf8');
        expect(source).not.toMatch(/from\s+['"]axios['"]|require\(\s*['"]axios['"]|window\.axios|\$axios|XMLHttpRequest|\bfetch\(/);
    });

    it.each(outsideApi.map((path) => [relative(SRC, path), path]))('%s does not hard-code an API path', (_name, path) => {
        expect(readFileSync(path, 'utf8')).not.toMatch(/['"`]\/(web-)?api\b/);
    });
});
