import { defineConfig } from 'vite';
import path from 'node:path';
import vue from '@vitejs/plugin-vue2';

// The frontend is a plain Vite SPA (index.html + dist/). In development it sits behind the "web" nginx service,
// which also sends /web-api and /api to the backend.
export default defineConfig({
    plugins: [
        vue({
            template: {
                compilerOptions: {
                    whitespace: 'preserve',
                },
            },
        }),
    ],
    publicDir: 'legacy/public',
    build: {
        outDir: 'dist',
        emptyOutDir: true,
    },
    server: {
        // Runs inside the "frontend" container; the browser reaches it through nginx (or the published port).
        host: '0.0.0.0',
        port: 5173,
        strictPort: true,
        watch: {
            usePolling: process.env.VITE_USE_POLLING === 'true',
            ignored: ['**/node_modules/**', '**/dist/**'],
        },
    },
    resolve: {
        alias: {
            // Legacy code imports "@/js/..." and "@/sass/...".
            '@': path.resolve(__dirname, 'legacy'),
        },
    },
});
