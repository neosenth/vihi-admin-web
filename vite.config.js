import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({
    plugins: [react()],
    server: {
        port: 5179,
    },
    preview: {
        port: 4179,
    },
    test: {
        environment: 'jsdom',
    },
});
