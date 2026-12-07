import { describe, expect, it } from "vitest";
import { lerStlDeReferencia } from "../../teste/referencia";
import { emTriangulos, extrairMalha, malhaValida } from "./malha";
import { carregarManifold } from "./manifold";
import { calcular } from "../nucleo/calcular";
import { CONFIG_PADRAO } from "../nucleo/config-padrao";
import { medidasDaPonteira, ponteira } from "./ponteira";
import type { MedidasPonteira } from "./ponteira";
import {
  areaDaMalha,
  arestasAbertas,
  caixaDaMalha,
  volumeDaMalha,
} from "./stl-leitura";

/** Medidas vindas de `calcular()` sobre a configuração da janela 233x144. */
const PONTEIRA_JANELA_233X144: MedidasPonteira = (() => {
  const r = calcular(CONFIG_PADRAO);
  if (!r.ok) throw new Error(r.erro.mensagem);
  return medidasDaPonteira(r.g);
})();

describe("medidasDaPonteira", () => {
  it("converte os campos de g da janela 233x144", () => {
    expect(PONTEIRA_JANELA_233X144).toEqual({
      laminaLargura: 100,
      laminaEspessura: 8,
      folgaEncaixe: 0.2,
      folgaLateral: 0.3,
      parede: 0.8,
      fundo: 1.2,
      bolso: 12,
      pinoDiametro: 8,
      pinoComprimento: 14,
    });
  });
});

describe("ponteira: equivalência com o gerar.py (janela 233x144)", () => {
  it("STL de referência é fechado", () => {
    const ref = lerStlDeReferencia("janela_233x144", "ponteira");
    expect(arestasAbertas(ref.posicoes)).toBe(0);
  });

  it("mesmo volume, área e caixa envolvente", async () => {
    const m = await carregarManifold();
    const ref = lerStlDeReferencia("janela_233x144", "ponteira");
    const s = ponteira(m, PONTEIRA_JANELA_233X144);
    try {
      const malha = extrairMalha(s);
      expect(malhaValida(malha)).toBe(true);
      const tri = emTriangulos(malha);

      expect(arestasAbertas(tri)).toBe(0);
      // Sólido único, sem furo passante nem cavidade fechada.
      expect(s.genus()).toBe(0);

      const volumeRef = volumeDaMalha(ref.posicoes);
      const areaRef = areaDaMalha(ref.posicoes);
      // As duas malhas guardam coordenadas em float32; a diferença esperada é
      // só de arredondamento.
      expect(Math.abs(volumeDaMalha(tri) - volumeRef)).toBeLessThan(0.01);
      expect(Math.abs(s.volume() - volumeRef)).toBeLessThan(0.01);
      expect(Math.abs(areaDaMalha(tri) - areaRef)).toBeLessThan(0.01);

      const c = caixaDaMalha(malha.posicoes);
      const cRef = caixaDaMalha(ref.posicoes);
      for (let eixo = 0; eixo < 3; eixo++) {
        expect(c.min[eixo]).toBeCloseTo(cRef.min[eixo]!, 4);
        expect(c.max[eixo]).toBeCloseTo(cRef.max[eixo]!, 4);
      }
    } finally {
      s.delete();
    }
  });

  it("medidas externas batem com a lista de peças (102 x 10 x 27)", async () => {
    const m = await carregarManifold();
    const s = ponteira(m, PONTEIRA_JANELA_233X144);
    try {
      const c = caixaDaMalha(extrairMalha(s).posicoes);
      expect(c.max[0]! - c.min[0]!).toBeCloseTo(102.2, 4);
      expect(c.max[1]! - c.min[1]!).toBeCloseTo(10, 4);
      expect(c.max[2]! - c.min[2]!).toBeCloseTo(27.2, 4);
      expect(c.min[2]).toBeCloseTo(0, 6);
    } finally {
      s.delete();
    }
  });
});

describe("ponteira: validação das medidas", () => {
  const com = (troca: Partial<MedidasPonteira>): MedidasPonteira => ({
    ...PONTEIRA_JANELA_233X144,
    ...troca,
  });

  it.each([
    ["laminaLargura", { laminaLargura: 0 }],
    ["bolso", { bolso: -1 }],
    ["parede", { parede: Number.NaN }],
    ["fundo", { fundo: Number.POSITIVE_INFINITY }],
  ] as const)("recusa %s inválido", async (nome, troca) => {
    const m = await carregarManifold();
    expect(() => ponteira(m, com(troca))).toThrow(new RegExp(nome));
  });

  it("recusa pino mais grosso que a espessura menos 1 mm", async () => {
    const m = await carregarManifold();
    expect(() => ponteira(m, com({ pinoDiametro: 9.5 }))).toThrow(/1 mm menor/);
  });

  it("recusa pino fino ou curto demais para o chanfro", async () => {
    const m = await carregarManifold();
    expect(() => ponteira(m, com({ pinoDiametro: 2 }))).toThrow(/maior que 2/);
    expect(() => ponteira(m, com({ pinoComprimento: 2 }))).toThrow(/2,2/);
  });

  it("aceita o limite: pino exatamente 1 mm menor que a espessura", async () => {
    const m = await carregarManifold();
    const s = ponteira(m, com({ pinoDiametro: 9 }));
    try {
      expect(s.genus()).toBe(0);
      expect(s.isEmpty()).toBe(false);
    } finally {
      s.delete();
    }
  });
});
