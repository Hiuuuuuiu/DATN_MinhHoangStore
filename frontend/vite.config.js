import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },

  server: {
    port: 5173,
    host: true,                          // expose ra 0.0.0.0 (cần cho ngrok / docker)
    allowedHosts: true,                 // cho phép mọi host (ngrok, localtunnel, ...)
    proxy: {
      "/api": {
        target: "http://localhost:5001",
        changeOrigin: true,
      },
      "/socket.io": {
        target: "http://localhost:5001",
        changeOrigin: true,
        ws: true,                        // WebSocket proxy — bắt buộc cho Socket.IO
      },
      "/meili": {
        target: "http://localhost:7700",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/meili/, ""),
      },
    },
  },

  preview: {
    port: 5173,
    host: true,
    allowedHosts: true,
  },

  build: {
    outDir: "dist",
    sourcemap: false,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ["react", "react-dom", "react-router"],
          ui:     ["@radix-ui/react-dialog", "@radix-ui/react-dropdown-menu",
                   "@radix-ui/react-select", "@radix-ui/react-tabs"],
          charts: ["recharts"],
          socket: ["socket.io-client"],
        },
      },
    },
  },
});