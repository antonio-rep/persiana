import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ATALHOS_DE_PAGINA, irPara } from "./atalhos-de-pagina";

describe("atalhos de página (D60)", () => {
  it("três partes, na ordem em que a tela estreita as empilha", () => {
    expect(ATALHOS_DE_PAGINA.map((a) => a.id)).toEqual(["visor", "medidas", "resumo"]);
    expect(ATALHOS_DE_PAGINA.map((a) => a.rotulo)).toEqual(["3D", "Medidas", "Resumo"]);
  });

  it("irPara rola até o começo do destino, com ou sem animação", () => {
    const pedidos: (ScrollIntoViewOptions | undefined)[] = [];
    const alvo = { scrollIntoView: (o?: ScrollIntoViewOptions) => pedidos.push(o) };
    irPara(alvo, false);
    irPara(alvo, true);
    expect(pedidos).toEqual([
      { behavior: "smooth", block: "start" },
      { behavior: "auto", block: "start" },
    ]);
  });
});

describe("estilo de tela estreita (D60)", () => {
  const css = readFileSync(new URL("../estilo.css", import.meta.url), "utf8");
  const estreita = css.slice(css.indexOf("@media (max-width: 48rem)"));

  it("empilha barra, visor, formulário e resumo, nesta ordem", () => {
    const areas = /grid-template-areas:([^;]+);/.exec(estreita)![1]!;
    expect(areas.match(/"[a-z]+"/g)).toEqual(['"barra"', '"visor"', '"painel"', '"resumo"']);
  });

  it("os atalhos ficam escondidos fora da tela estreita e aparecem nela", () => {
    const fora = css.slice(0, css.indexOf("@media (max-width: 48rem)"));
    expect(fora).toMatch(/\.atalhos-de-pagina\s*\{[^}]*display:\s*none/);
    expect(estreita).toMatch(/\.atalhos-de-pagina\s*\{[^}]*display:\s*flex/);
  });

  it("toque: 44 px nos controles, 36 px nas pastilhas, fonte de 16 px nos campos", () => {
    const toque = css.slice(css.indexOf("@media (max-width: 48rem), (pointer: coarse)"));
    expect(toque.length).toBeGreaterThan(100);
    expect(toque).toMatch(/min-height:\s*2\.75rem/);
    expect(toque).toMatch(/min-height:\s*2\.25rem/);
    expect(toque).toMatch(/font-size:\s*1rem/);
  });
});
