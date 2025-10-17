import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
    plugins: [react()],
    server: {
        port: 5173,
        proxy: {
            '/auth': 'http://localhost:5055',
            '/cv': 'http://localhost:5055',
            '/jobs': 'http://localhost:5055',
            '/apply': 'http://localhost:5055',
            '/user': 'http://localhost:5055',
        },
    },
    build: {
        // Performance optimizations
        target: 'es2015',
        minify: 'terser',
        terserOptions: {
            compress: {
                drop_console: true, // Remove console logs in production
                drop_debugger: true,
            },
        },
        // Code splitting
        rollupOptions: {
            output: {
                manualChunks: {
                    // Separate vendor chunks for better caching
                    'react-vendor': ['react', 'react-dom'],
                    'ui-vendor': ['lucide-react', 'framer-motion', 'sonner'],
                    'state-vendor': ['zustand'],
                },
            },
        },
        // Chunk size warnings
        chunkSizeWarningLimit: 1000,
        // Source maps for production debugging (optional)
        sourcemap: false,
    },
    // Optimize dependencies
    optimizeDeps: {
        include: ['react', 'react-dom', 'lucide-react'],
    },
});
