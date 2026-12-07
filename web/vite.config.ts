import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { montarCsp } from "./seguranca/csp";

/**
 * Injeta a CSP como primeiro elemento do <head>, só no build.
 *
 * No servidor de desenvolvimento ela não entra: o Vite injeta estilos em linha
 * e abre um WebSocket para recarregar a página, e liberar isso enfraqueceria a
 * política. A conferência da CSP é feita sempre sobre o build (`npm run preview`).
 */
function cspNoBuild(): Plugin {
  return {
    name: "persiana-csp",
    apply: "build",
    transformIndexHtml() {
      return [
        {
          tag: "meta",
          attrs: {
            "http-equiv": "Content-Security-Policy",
            content: montarCsp(),
          },
          injectTo: "head-prepend",
        },
      ];
    },
  };
}

export default defineConfig({
  // Caminhos relativos: o site funciona na raiz ou em subpasta (GitHub Pages).
  base: "./",
  plugins: [cspNoBuild()],
  build: {
    target: "es2022",
    sourcemap: true,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "seguranca/**/*.test.ts"],
  },
});
