import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// In development the API runs on its own port; proxy it so the browser sees one origin.
const apiTarget = process.env.VITE_API_PROXY_TARGET ?? "http://localhost:3001";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": apiTarget,
    },
  },
});
