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
    },
    test: {
        environment: 'jsdom',
        globals: true,
    },
});
