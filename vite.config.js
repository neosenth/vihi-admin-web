import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({
    plugins: [react(), tailwindcss()],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        },
    },
    server: {
        port: 5179,
        host: '0.0.0.0',
    },
    preview: {
        port: 4179,
        host: '0.0.0.0',
    },
    build: {
        target: 'es2022',
        sourcemap: false,
        chunkSizeWarningLimit: 700,
        rollupOptions: {
            output: {
                // Split the eager framework/UI vendors into separately-cached chunks so
                // the app-code entry stays small, the initial load parallelizes, and
                // vendors stay cached across deploys (only app code changes per release).
                // Only EAGER deps are named here — lazy-only deps (recharts, hls.js,
                // react-table, react-easy-crop) are left to Rollup so they stay with the
                // lazy route that imports them and never enter the initial load.
                manualChunks: function (id) {
                    if (!id.includes('node_modules'))
                        return undefined;
                    if (id.includes('node_modules/react-router'))
                        return 'react-vendor';
                    if (id.includes('node_modules/react-dom/') ||
                        id.includes('node_modules/react/') ||
                        id.includes('node_modules/scheduler/')) {
                        return 'react-vendor';
                    }
                    if (id.includes('node_modules/@tanstack/react-query'))
                        return 'query-vendor';
                    if (id.includes('node_modules/@radix-ui/'))
                        return 'radix-vendor';
                    if (id.includes('node_modules/lucide-react/'))
                        return 'icons-vendor';
                    if (id.includes('node_modules/cmdk/'))
                        return 'icons-vendor';
                    return undefined;
                },
            },
        },
    },
    test: {
        environment: 'jsdom',
        globals: true,
    },
});
