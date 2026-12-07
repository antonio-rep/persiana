import { defineConfig } from "vitest/config";

export default defineConfig({
  // Caminhos relativos: o site funciona na raiz ou em subpasta (GitHub Pages).
  base: "./",
  build: {
    target: "es2022",
    sourcemap: true,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
