import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    nodePolyfills(),
  ],
  optimizeDeps: {
    exclude: ['framer-motion']
  },
  server: {
    host: "0.0.0.0",
    port: 3224,
    proxy: {
      '/api': {
        target: 'http://localhost:6224',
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
