import { describe, expect, it } from "vitest";
import { malhaValida } from "./malha";
import { carregarManifold } from "./manifold";
import { emPosicaoDeImpressao, gerarPeca } from "./pecas";
import { PECAS, ehResposta } from "./protocolo";
import { caixaDaMalha } from "./stl-leitura";
import { calcular } from "../nucleo/calcular";
import type { Geometria } from "../nucleo/calcular";
import { CONFIG_PADRAO } from "../nucleo/config-padrao";

function geometriaPadrao(): Geometria {
  const r = calcular(CONFIG_PADRAO);
  if (!r.ok) throw new Error(r.erro.mensagem);
  return r.g;
}

describe("gerarPeca", () => {
  it("ponteira: malha válida, que passa na validação do protocolo", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    const p = gerarPeca(m, "ponteira", g);
    expect(malhaValida(p)).toBe(true);
    expect(p.volume).toBeCloseTo(4046.817, 2);
    expect(
      ehResposta({ tipo: "peca", id: 1, peca: "ponteira", ...p, milissegundos: 1 }),
    ).toBe(true);
  });

  it("malha continua legível depois de novas alocações no WASM (é cópia)", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    const p = gerarPeca(m, "ponteira", g);
    const copia = p.posicoes.slice();
    for (let i = 0; i < 50; i++) gerarPeca(m, "ponteira", g);
    expect(p.posicoes).toEqual(copia);
  });

  it("libera o sólido: gerar muitas vezes não acumula memória no WASM", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    const mb = (): number => process.memoryUsage().external / 1_048_576;
    for (let i = 0; i < 50; i++) gerarPeca(m, "ponteira", g);
    const antes = mb();
    for (let i = 0; i < 2_000; i++) gerarPeca(m, "ponteira", g);
    expect(mb() - antes).toBeLessThan(20);
  });
});

describe("gerarPeca: todas as peças do protocolo", () => {
  it.each(PECAS)("%s: malha válida, aceita pelo protocolo, na posição de impressão", async (peca) => {
    const m = await carregarManifold();
    const p = gerarPeca(m, peca, geometriaPadrao());
    expect(malhaValida(p)).toBe(true);
    expect(p.volume).toBeGreaterThan(100);
    expect(ehResposta({ tipo: "peca", id: 1, peca, ...p, milissegundos: 1 })).toBe(true);
    const c = caixaDaMalha(p.posicoes);
    expect(c.min[0]! + c.max[0]!).toBeCloseTo(0, 5);
    expect(c.min[1]! + c.max[1]!).toBeCloseTo(0, 5);
    expect(c.min[2]).toBeCloseTo(0, 6);
  });

  it("passador: volume da janela de referência", async () => {
    const m = await carregarManifold();
    expect(gerarPeca(m, "passador", geometriaPadrao()).volume).toBeCloseTo(3064.55, 1);
  });

  it.each(PECAS)("%s: gerar muitas vezes não acumula memória no WASM", async (peca) => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    const mb = (): number => process.memoryUsage().external / 1_048_576;
    for (let i = 0; i < 30; i++) gerarPeca(m, peca, g);
    const antes = mb();
    for (let i = 0; i < 300; i++) gerarPeca(m, peca, g);
    expect(mb() - antes).toBeLessThan(20);
  }, 60_000);
});

describe("emPosicaoDeImpressao", () => {
  it("centra em XY e apoia em Z = 0 um sólido fora do lugar", async () => {
    const m = await carregarManifold();
    const fora = m.Manifold.cube([10, 4, 6]).translate([100, -50, 7]);
    const s = emPosicaoDeImpressao(fora);
    try {
      const { min, max } = s.boundingBox();
      expect(min).toEqual([-5, -2, 0]);
      expect(max).toEqual([5, 2, 6]);
      expect(s.volume()).toBeCloseTo(240, 9);
    } finally {
      s.delete();
    }
  });

  it("devolve o próprio sólido quando já está no lugar", async () => {
    const m = await carregarManifold();
    const s = m.Manifold.cube([10, 4, 6], false).translate([-5, -2, 0]);
    const mesmo = emPosicaoDeImpressao(s);
    try {
      expect(mesmo).toBe(s);
    } finally {
      mesmo.delete();
    }
  });

  it("recusa sólido vazio", async () => {
    const m = await carregarManifold();
    const cubo = m.Manifold.cube([1, 1, 1]);
    const vazio = cubo.subtract(cubo);
    cubo.delete();
    expect(() => emPosicaoDeImpressao(vazio)).toThrow(/peça vazia/);
  });

  it("deslocar muitas vezes não acumula memória no WASM (o sólido recebido é liberado)", async () => {
    const m = await carregarManifold();
    const mb = (): number => process.memoryUsage().external / 1_048_576;
    const uma = (): void => {
      const base = m.Manifold.sphere(10, 64);
      const fora = base.translate([30, 20, 10]);
      base.delete();
      emPosicaoDeImpressao(fora).delete();
    };
    for (let i = 0; i < 30; i++) uma();
    const antes = mb();
    for (let i = 0; i < 600; i++) uma();
    expect(mb() - antes).toBeLessThan(20);
  }, 60_000);
});
