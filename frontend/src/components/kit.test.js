// Every kit component compiles (a <script setup> mistake such as a validator referencing a local variable
// otherwise only shows up in the Storybook build) and uses <script setup>.
import { describe, expect, it } from 'vitest';

const modules = import.meta.glob('./**/*.vue', { eager: true });
const sources = import.meta.glob('./**/*.vue', { eager: true, query: '?raw', import: 'default' });

describe('kit components', () => {
    it.each(Object.keys(modules))('%s compiles to a component', (path) => {
        expect(modules[path].default).toBeTruthy();
    });

    it.each(Object.keys(sources))('%s uses <script setup>', (path) => {
        expect(sources[path]).toContain('<script setup>');
    });
});
