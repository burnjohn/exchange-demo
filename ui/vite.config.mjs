import { defineConfig } from 'vite';
import path from 'node:path';
import vue from '@vitejs/plugin-vue2';

// The ui part is a plain Vite SPA (index.html + dist/). In development it sits behind the "web" nginx service,
// which also sends /api to the backend.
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
    publicDir: 'public',
    build: {
        outDir: 'dist',
        emptyOutDir: true,
    },
    server: {
        // Runs inside the "ui" container; the browser reaches it through nginx (or the published port).
        host: '0.0.0.0',
        port: 5173,
        strictPort: true,
        // Vite 5.4.12+ answers 403 to an unknown Host; the e2e suite reaches the app as http://web (nginx service).
        allowedHosts: ['web'],
        watch: {
            usePolling: process.env.VITE_USE_POLLING === 'true',
            ignored: ['**/node_modules/**', '**/dist/**'],
        },
    },
    resolve: {
        alias: {
            // "@/..." is ui/src.
            '@': path.resolve(__dirname, 'src'),
        },
    },
});
