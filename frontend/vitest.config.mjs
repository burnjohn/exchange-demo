import { defineConfig } from 'vitest/config';
import path from 'node:path';

// Plain logic only: no Vue plugin and no DOM needed (env node).
export default defineConfig({
    test: {
        environment: 'node',
        include: ['src/**/*.test.js', 'tests/**/*.test.js'],
        reporters: ['dot'],
    },
    resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
});
