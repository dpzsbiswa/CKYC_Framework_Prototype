import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import basicSsl from '@vitejs/plugin-basic-ssl';

// Vite config for Customer Portal (port 8081)
export default defineConfig(({ mode }) => ({
  root: '.',
  publicDir: 'public',
  server: {
    host: "::",
    port: 8081,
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
    // Custom plugin to use customer HTML and entry point
    {
      name: 'html-transform-customer',
      transformIndexHtml(html) {
        return html
          .replace(/src\/main\.tsx/g, 'src/main.customer.tsx')
          .replace(/<title>.*<\/title>/, '<title>CKYC Nepal - Customer Portal</title>');
      },
    },
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
