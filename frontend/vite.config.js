import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    nodePolyfills(),
  ],
  esbuild: {
    drop: ['console', 'debugger']
  },
  optimizeDeps: {
    exclude: ['framer-motion']
  },
  server: {
    host: "127.0.0.1",
    port: 3224,
    allowedHosts: ["dev.hubverse.in"],
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    },
    hmr: {
    },
    proxy: {
      '/events': {
        target: 'http://127.0.0.1:5001/hubverse-8d4e2/us-central1/eventSettingsApi',
        secure: false,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/events/, '')
      },
      '/api/events': {
        target: 'http://127.0.0.1:5001/hubverse-8d4e2/us-central1/eventSettingsApi',
        secure: false,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/events/, '')
      },
      '/api': {
        target: 'https://upload.hubverse.in',
        secure: false,
        changeOrigin: true
      },
      '/ef-be/api': {
        target: 'https://upload.hubverse.in',
        secure: false,
        changeOrigin: true
      }
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/react-router') || id.includes('/react-is/') || id.includes('/scheduler/')) return 'react-core';
            if (id.includes('/firebase/')) return 'firebase';
            if (id.includes('/framer-motion/')) return 'motion';
            if (id.includes('/jspdf/') || id.includes('/html2canvas/')) return 'pdf-core';
            if (id.includes('/three/') || id.includes('/gsap/')) return 'visual-engine';
            if (id.includes('/lucide-react/')) return 'icons-lucide';
            if (id.includes('/react-icons/')) return 'icons-react';
            if (id.includes('/swiper/')) return 'ui-components';
            if (id.includes('/html5-qrcode/') || id.includes('/qr-scanner/') || id.includes('/qrcode.react/')) return 'qr-engine';
            if (id.includes('/date-fns/')) return 'date-utils';
            if (id.includes('/colorthief/') || id.includes('/fernet/')) return 'utils-core';
            // Removing the 'vendor' catch-all. Vite will automatically chunk the rest safely!
          }
        }
      }
    },
    chunkSizeWarningLimit: 1000 
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/__tests__/setup.js'],
    include: ['src/**/*.test.{js,jsx}']
  }
})
