// Every kit component compiles (a <script setup> mistake such as a validator referencing a local variable
// otherwise only shows up in the Storybook build) and uses <script setup>.
import { describe, expect, it } from 'vitest';

// Every component is a kit component now (redesign AC-40, AC-44: the old SPA widgets are deleted), and so are the
// screens under src/reports.
const modules = { ...import.meta.glob('./**/*.vue', { eager: true }), ...import.meta.glob('../reports/**/*.vue', { eager: true }) };
const sources = {
    ...import.meta.glob('./**/*.vue', { eager: true, query: '?raw', import: 'default' }),
    ...import.meta.glob('../reports/**/*.vue', { eager: true, query: '?raw', import: 'default' }),
};

describe('kit components', () => {
    it.each(Object.keys(modules))('%s compiles to a component', (path) => {
        expect(modules[path].default).toBeTruthy();
    });

    it.each(Object.keys(sources))('%s uses <script setup>', (path) => {
        expect(sources[path]).toContain('<script setup>');
    });
});
