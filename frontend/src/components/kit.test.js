// Every kit component compiles (a <script setup> mistake such as a validator referencing a local variable
// otherwise only shows up in the Storybook build) and uses <script setup>.
import { describe, expect, it } from 'vitest';

// The kit is the component folders of the redesign; the SPA's own components (flat .vue files here and DatePicker/)
// predate it and follow frontend/AGENTS.md's SPA rules instead.
const KIT = (path) => !path.startsWith('./DatePicker/');
const pick = (all) => Object.fromEntries(Object.entries(all).filter(([path]) => KIT(path)));
const modules = pick(import.meta.glob('./*/**/*.vue', { eager: true }));
const sources = pick(import.meta.glob('./*/**/*.vue', { eager: true, query: '?raw', import: 'default' }));

describe('kit components', () => {
    it.each(Object.keys(modules))('%s compiles to a component', (path) => {
        expect(modules[path].default).toBeTruthy();
    });

    it.each(Object.keys(sources))('%s uses <script setup>', (path) => {
        expect(sources[path]).toContain('<script setup>');
    });
});
