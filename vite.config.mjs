import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import path from 'node:path';
import vue from '@vitejs/plugin-vue2';

export default defineConfig({
    plugins: [
        vue({
            template: {
                compilerOptions: {
                    whitespace: 'preserve',
                },
            },
        }),
        laravel({
            input: [
                'resources/sass/app.scss',
                'resources/sass/custom.scss',
                'resources/js/app.js',
            ],
            refresh: true,
        }),
    ],
    server: {
        // Runs inside the "node" container, the browser reaches it through the published port.
        host: '0.0.0.0',
        port: 5173,
        strictPort: true,
        origin: 'http://localhost:5173',
        cors: true,
        hmr: {
            host: 'localhost',
        },
        watch: {
            usePolling: process.env.VITE_USE_POLLING === 'true',
            ignored: ['**/vendor/**', '**/node_modules/**', '**/storage/**'],
        },
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, 'resources'),
        },
    },
});
