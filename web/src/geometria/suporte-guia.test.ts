import type { Manifold } from "manifold-3d";
import { describe, expect, it } from "vitest";
import {
  JANELAS_DE_REFERENCIA,
  compararComStl,
  geometriaDeReferencia,
} from "../../teste/comparacao";
import { lerStlDeReferencia } from "../../teste/referencia";
import { carregarManifold } from "./manifold";
import { emPosicaoDeImpressao } from "./pecas";
import {
  COMPRIMENTO_DO_TESTE,
  camposDoSuporte,
  suporteGuia,
  testeDoSuporte,
} from "./suporte-guia";
import type { CamposDoSuporte } from "./suporte-guia";

/** Suporte da guia e corpo de prova (F4.5, D47). */

const g = geometriaDeReferencia("config_janela_233x144.json");
const CAMPOS = camposDoSuporte(g);

function partesDe(s: Manifold): number {
  const partes = s.decompose();
  try {
    return partes.length;
  } finally {
    for (const parte of partes) parte.delete();
  }
}

describe("camposDoSuporte", () => {
  it("recorta de g os 13 campos que o suporte usa, sem mudar valores", () => {
    expect(Object.keys(CAMPOS)).toHaveLength(13);
    for (const [campo, valor] of Object.entries(CAMPOS)) {
      expect(valor, campo).toBe(g[campo as keyof CamposDoSuporte]);
    }
  });
});

describe.each(JANELAS_DE_REFERENCIA)("suporte contra o STL do gerar.py (%s, %s)", (arquivo, janela) => {
  it.each([
    ["suporte_guia", suporteGuia],
    ["teste_suporte", testeDoSuporte],
  ] as const)("%s: mesmo volume, área e caixa envolvente; malha fechada", async (nome, fazer) => {
    const m = await carregarManifold();
    const ref = lerStlDeReferencia(janela, nome);
    const s = emPosicaoDeImpressao(fazer(m, camposDoSuporte(geometriaDeReferencia(arquivo))));
    try {
      const d = compararComStl(s, ref);
      expect(d.defeitos).toEqual([]);
      expect(d.abertasNaReferencia).toBe(0);
      expect(d.volumeDaReferencia).toBeGreaterThan(1000);
      expect(d.volume).toBeLessThan(0.02);
      expect(d.volumeDoSolido).toBeLessThan(0.02);
      expect(d.area).toBeLessThan(0.02);
      expect(d.caixa).toBeLessThan(5e-5);
    } finally {
      s.delete();
    }
  });
});

describe("suporte da guia: forma", () => {
  it("peça única com cinco furos: dois de pressão, dois oblongos e o do perfil", async () => {
    const m = await carregarManifold();
    const s = suporteGuia(m, CAMPOS);
    try {
      expect(partesDe(s)).toBe(1);
      expect(s.genus()).toBe(5);
      const { min, max } = s.boundingBox();
      expect(min[0]).toBeCloseTo(0, 6);
      expect(max[0]).toBeCloseTo(g.sup_comp, 6);
      expect(max[1] - min[1]).toBeCloseTo(g.g_base, 6);
      expect(min[2]).toBeCloseTo(0, 6);
      // O ressalto da porca só passa das abas do bolso quando é mais alto que elas.
      expect(max[2]).toBeCloseTo(Math.max(g.g_alt, g.g_fundo + g.ressalto), 6);
    } finally {
      s.delete();
    }
  });

  it("corpo de prova: 22 mm do suporte, com um furo de pressão e um oblongo inteiros", async () => {
    const m = await carregarManifold();
    const inteiro = suporteGuia(m, CAMPOS);
    const s = testeDoSuporte(m, CAMPOS);
    try {
      expect(partesDe(s)).toBe(1);
      // O furo do perfil fica no plano de corte: vira meia-cana, não conta.
      expect(s.genus()).toBe(2);
      const { min, max } = s.boundingBox();
      expect(min[0]).toBeCloseTo(0, 6);
      expect(max[0]).toBeCloseTo(COMPRIMENTO_DO_TESTE, 6);
      expect(max[1] - min[1]).toBeCloseTo(g.g_base, 6);
      expect(s.volume()).toBeLessThan(inteiro.volume());
      // Simetria do suporte: as duas metades em X têm o mesmo volume.
      expect(s.volume()).toBeCloseTo(inteiro.volume() / 2, 6);
    } finally {
      inteiro.delete();
      s.delete();
    }
  });

  it("parafuso de parede mais grosso tira mais material", async () => {
    const m = await carregarManifold();
    const a = suporteGuia(m, CAMPOS);
    const b = suporteGuia(m, { ...CAMPOS, d_parede: CAMPOS.d_parede + 1 });
    try {
      expect(b.volume()).toBeLessThan(a.volume());
    } finally {
      a.delete();
      b.delete();
    }
  });
});

describe("suporte da guia: recusas de medida", () => {
  it.each([
    ["sup_comp", { sup_comp: 0 }, /sup_comp deve ser um número positivo/],
    ["yf", { yf: Number.NaN }, /yf deve ser um número positivo/],
    ["boss", { boss: Number.POSITIVE_INFINITY }, /boss deve ser um número positivo/],
    ["bolso maior que o corpo", { bolso_larg: CAMPOS.g_larg }, /larguras devem crescer/],
    ["corpo maior que a base", { g_larg: CAMPOS.g_base }, /larguras devem crescer/],
    ["fundo alto", { g_fundo: CAMPOS.g_alt }, /menor que g_alt/],
    ["suporte curto", { sup_comp: 30 }, /curto demais/],
    ["porca alta", { porca_alt: CAMPOS.g_fundo + CAMPOS.ressalto }, /porca alta demais/],
    ["porca larga", { porca_chave: CAMPOS.boss }, /não cabe no ressalto/],
    ["pressão grosso", { d_pressao: CAMPOS.porca_chave }, /menor que a chave/],
    ["ressalto fora", { yf: CAMPOS.g_base / 2 }, /sai da base/],
  ] as const)("recusa %s", async (_nome, troca, mensagem) => {
    const m = await carregarManifold();
    expect(() => suporteGuia(m, { ...CAMPOS, ...troca })).toThrow(mensagem);
    expect(() => testeDoSuporte(m, { ...CAMPOS, ...troca })).toThrow(mensagem);
  });
});
