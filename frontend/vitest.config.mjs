import { defineConfig } from 'vitest/config';

// Pure-function tests only for now: no Vue plugin and no DOM needed.
export default defineConfig({
    test: {
        environment: 'node',
        include: ['legacy/js/**/*.test.js', 'src/**/*.test.js', 'tests/**/*.test.js'],
        reporters: ['dot'],
    },
});
