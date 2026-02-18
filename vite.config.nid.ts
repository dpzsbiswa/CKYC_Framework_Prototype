import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import basicSsl from '@vitejs/plugin-basic-ssl';

// Vite config for NID Admin Portal (port 8083)
export default defineConfig(({ mode }) => ({
  root: '.',
  publicDir: 'public',
  server: {
    host: "::",
    port: 8083,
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
    // Custom plugin to use NID HTML and entry point
    {
      name: 'html-transform-nid',
      transformIndexHtml(html) {
        return html
          .replace(/src\/main\.tsx/g, 'src/main.nid.tsx')
          .replace(/<title>.*<\/title>/, '<title>CKYC Nepal - NID Admin Portal</title>');
      },
    },
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
