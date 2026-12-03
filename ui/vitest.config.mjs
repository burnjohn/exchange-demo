import vue from '@vitejs/plugin-vue2';
import { defineConfig } from 'vitest/config';
import path from 'node:path';

// Node by default (pure functions); component tests opt into the DOM with `// @vitest-environment jsdom`
// and mount SFCs through the Vue 2 plugin with @vue/test-utils 1.
export default defineConfig({
    plugins: [vue()],
    test: {
        environment: 'node',
        include: ['src/**/*.test.js', 'tests/**/*.test.js'],
        reporters: ['dot'],
    },
    resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
});
