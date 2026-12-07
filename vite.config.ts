import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/reference/**"],
    },
  },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 2400,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/@dimforge/")) return "physics";
        },
      },
    },
  },
  test: { include: ["tests/unit/**/*.test.ts", "src/**/*.test.ts"] },
});
