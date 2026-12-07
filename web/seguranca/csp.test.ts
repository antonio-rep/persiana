import { describe, expect, it } from "vitest";
import { DIRETIVAS_CSP, montarCsp } from "./csp";

/** Fontes que a política pode conter. Qualquer outra faz o teste falhar. */
const FONTES_PERMITIDAS = new Set(["'none'", "'self'", "'wasm-unsafe-eval'"]);

describe("política de CSP: trava contra afrouxamento", () => {
  it("só usa fontes da lista permitida", () => {
    for (const [nome, fontes] of Object.entries(DIRETIVAS_CSP)) {
      for (const fonte of fontes) {
        expect(FONTES_PERMITIDAS.has(fonte), `${nome}: ${fonte}`).toBe(true);
      }
    }
  });

  it("não contém unsafe-inline, unsafe-eval, curinga, esquema solto nem origem externa", () => {
    const csp = montarCsp();
    expect(csp).not.toMatch(/'unsafe-inline'/);
    expect(csp).not.toMatch(/'unsafe-eval'/);
    expect(csp).not.toMatch(/'unsafe-hashes'/);
    expect(csp).not.toContain("*");
    expect(csp).not.toMatch(/\b(https?|wss?|data|blob|filesystem):/);
  });

  it("começa negando tudo", () => {
    expect(DIRETIVAS_CSP["default-src"]).toEqual(["'none'"]);
    expect(montarCsp().startsWith("default-src 'none'")).toBe(true);
  });

  it("'wasm-unsafe-eval' aparece só em script-src", () => {
    for (const [nome, fontes] of Object.entries(DIRETIVAS_CSP)) {
      expect(fontes.includes("'wasm-unsafe-eval'")).toBe(nome === "script-src");
    }
  });

  it("'none' nunca vem acompanhado de outra fonte", () => {
    for (const fontes of Object.values(DIRETIVAS_CSP)) {
      if (fontes.includes("'none'")) {
        expect(fontes).toEqual(["'none'"]);
      }
    }
  });

  it("fecha base-uri e form-action, que default-src não cobre", () => {
    expect(DIRETIVAS_CSP["base-uri"]).toEqual(["'none'"]);
    expect(DIRETIVAS_CSP["form-action"]).toEqual(["'none'"]);
  });

  it("não usa diretivas que <meta> ignora", () => {
    for (const ignorada of ["frame-ancestors", "sandbox", "report-uri", "report-to"]) {
      expect(Object.keys(DIRETIVAS_CSP)).not.toContain(ignorada);
    }
  });

  it("texto final é o esperado", () => {
    expect(montarCsp()).toBe(
      "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; " +
        "style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; " +
        "base-uri 'none'; form-action 'none'",
    );
  });
});

describe("montarCsp: entradas recusadas", () => {
  it.each([
    ["nome com espaço", { "script src": ["'self'"] }],
    ["nome com ponto e vírgula", { "script-src;": ["'self'"] }],
    ["diretiva vazia", { "script-src": [] }],
    ["fonte vazia", { "script-src": [""] }],
    ["fonte com ponto e vírgula", { "script-src": ["'self'; img-src *"] }],
    ["fonte com vírgula", { "script-src": ["'self',"] }],
    ["fonte com aspas duplas", { "script-src": ['"'] }],
    ["fonte com espaço", { "script-src": ["'self' *"] }],
  ])("%s", (_nome, diretivas) => {
    expect(() => montarCsp(diretivas)).toThrow(/CSP/);
  });
});
