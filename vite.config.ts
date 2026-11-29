import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: { target: "es2022", chunkSizeWarningLimit: 1500, assetsInlineLimit: 0 },
  test: { include: ["tests/**/*.test.ts"], environment: "node", testTimeout: 120000 }
} as never);
