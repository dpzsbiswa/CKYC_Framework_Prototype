import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import basicSsl from '@vitejs/plugin-basic-ssl';

// Vite config for Admin Portal (port 8082)
export default defineConfig(({ mode }) => ({
  root: '.',
  publicDir: 'public',
  server: {
    host: "::",
    port: 8082,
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
    // Custom plugin to use admin HTML and entry point
    {
      name: 'html-transform-admin',
      transformIndexHtml(html) {
        return html
          .replace(/src\/main\.tsx/g, 'src/main.admin.tsx')
          .replace(/<title>.*<\/title>/, '<title>CKYC Nepal - Admin Portal</title>');
      },
    },
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
