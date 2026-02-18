import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import basicSsl from '@vitejs/plugin-basic-ssl';

// Vite config for Landing Page (port 8080)
// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  root: '.',
  publicDir: 'public',
  server: {
    host: "::",
    port: 8080,
    https: true, // Enable HTTPS
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  plugins: [
    react(),
    basicSsl(), // Auto-generate SSL certificates for HTTPS
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
