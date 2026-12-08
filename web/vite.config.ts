import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { NOME_DO_SERVICE_WORKER, VARIAVEL_DO_MODO, modoDoServiceWorker, montarServiceWorkerDoBuild } from "./offline/montar";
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

/**
 * Emite o `sw.js` com a lista e a versão dos arquivos do build (D61). Roda por
 * último, para a lista já ter o `index.html` com a CSP e os nomes com hash.
 *
 * Com a variável de ambiente `PERSIANA_SW=desligar`, emite no lugar o `sw.js` de
 * desligamento de emergência (`offline/sw-desligamento.js`). Padrão: o normal.
 */
function serviceWorkerNoBuild(): Plugin {
  return {
    name: "persiana-offline",
    apply: "build",
    enforce: "post",
    buildStart() {
      // Valor não aceito na variável: o build para logo, antes de construir.
      modoDoServiceWorker(process.env[VARIAVEL_DO_MODO]);
    },
    generateBundle(_opcoes, pacote) {
      const arquivos = Object.values(pacote).map((item) => ({
        nome: item.fileName,
        conteudo: item.type === "chunk" ? item.code : item.source,
      }));
      const { modo, texto } = montarServiceWorkerDoBuild(
        process.env[VARIAVEL_DO_MODO],
        (arquivo) => readFileSync(new URL(`./offline/${arquivo}`, import.meta.url), "utf8"),
        arquivos,
      );
      if (modo !== "normal") {
        this.warn(`${VARIAVEL_DO_MODO}: este build emite o sw.js de DESLIGAMENTO de emergência, não o normal`);
      }
      this.emitFile({ type: "asset", fileName: NOME_DO_SERVICE_WORKER, source: texto });
    },
  };
}

export default defineConfig({
  // Caminhos relativos: o site funciona na raiz ou em subpasta (GitHub Pages).
  base: "./",
  plugins: [cspNoBuild(), serviceWorkerNoBuild()],
  build: {
    target: "es2022",
    sourcemap: true,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "seguranca/**/*.test.ts", "offline/**/*.test.ts"],
  },
});
