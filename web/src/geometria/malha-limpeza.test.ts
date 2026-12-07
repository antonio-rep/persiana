import { describe, expect, it } from "vitest";
import { geometriaDaVariacao, geometriaDeReferencia } from "../../teste/comparacao";
import { lerReferenciaDePecas } from "../../teste/referencia";
import {
  emTriangulos,
  extrairMalha,
  limparMalha,
  malhaFechada,
  malhaParaImprimir,
} from "./malha";
import type { MalhaIndexada } from "./malha";
import { carregarManifold } from "./manifold";
import { emPosicaoDeImpressao } from "./pecas";
import { segmentosDaTravessa } from "./segmentos";
import { arestasAbertas, volumeDaMalha } from "./stl-leitura";
import { camposDaTravessa, travessa } from "./travessa";

/** Tetraedro fechado, orientado para fora. */
function tetraedro(): MalhaIndexada {
  return {
    posicoes: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]),
    indices: new Uint32Array([0, 2, 1, 0, 1, 3, 1, 2, 3, 0, 3, 2]),
  };
}

function comTriangulos(m: MalhaIndexada, extras: number[]): MalhaIndexada {
  return { posicoes: m.posicoes, indices: new Uint32Array([...m.indices, ...extras]) };
}

describe("malhaFechada", () => {
  it("tetraedro é fechado", () => {
    expect(malhaFechada(tetraedro())).toBe(true);
  });

  it("falta de um triângulo, triângulo virado ou repetido: não é", () => {
    const t = tetraedro();
    expect(malhaFechada({ posicoes: t.posicoes, indices: t.indices.slice(3) })).toBe(false);
    const virado = t.indices.slice();
    [virado[0], virado[1]] = [virado[1]!, virado[0]!];
    expect(malhaFechada({ posicoes: t.posicoes, indices: virado })).toBe(false);
    expect(malhaFechada(comTriangulos(t, [0, 2, 1]))).toBe(false);
  });

  it("malha vazia, com índice fora ou com vértice repetido no triângulo: não é", () => {
    const t = tetraedro();
    expect(malhaFechada({ posicoes: t.posicoes, indices: new Uint32Array() })).toBe(false);
    expect(malhaFechada(comTriangulos(t, [0, 1, 9]))).toBe(false);
    expect(malhaFechada(comTriangulos(t, [0, 0, 1]))).toBe(false);
  });

  it("aba (dois triângulos opostos sobre os mesmos vértices) passa: é para `limparMalha` tirar antes", () => {
    // Fechada e orientada pelos índices, mas sem volume: por isso a limpeza vem antes.
    const aba = { posicoes: tetraedro().posicoes, indices: new Uint32Array([0, 1, 2, 2, 1, 0]) };
    expect(malhaFechada(aba)).toBe(true);
    expect(limparMalha(aba).indices).toHaveLength(0);
    expect(malhaFechada(limparMalha(aba))).toBe(false);
  });
});

describe("limparMalha", () => {
  it("malha limpa sai igual", () => {
    const t = tetraedro();
    const limpa = limparMalha(t);
    expect(limpa.posicoes).toEqual(t.posicoes);
    expect(limpa.indices).toEqual(t.indices);
  });

  it("solda vértices na mesma posição (zero negativo incluído)", () => {
    // O mesmo tetraedro com cada triângulo usando vértices próprios.
    const t = tetraedro();
    const posicoes: number[] = [];
    for (const i of t.indices) posicoes.push(t.posicoes[i * 3]!, t.posicoes[i * 3 + 1]!, t.posicoes[i * 3 + 2]!);
    posicoes[0] = -0;
    const solta = { posicoes: new Float32Array(posicoes), indices: Uint32Array.from({ length: 12 }, (_, i) => i) };
    expect(malhaFechada(solta)).toBe(false);
    const limpa = limparMalha(solta);
    expect(limpa.posicoes).toHaveLength(12);
    expect(malhaFechada(limpa)).toBe(true);
    expect(volumeDaMalha(emTriangulos(limpa))).toBeCloseTo(1 / 6, 7);
  });

  it("tira triângulo com vértice repetido", () => {
    const limpa = limparMalha(comTriangulos(tetraedro(), [1, 1, 2]));
    expect(limpa.indices).toHaveLength(12);
    expect(malhaFechada(limpa)).toBe(true);
  });

  it("tira a aba, em qualquer rotação dos índices, e só aos pares", () => {
    const t = tetraedro();
    for (const aba of [
      [0, 1, 2, 2, 1, 0],
      [1, 2, 0, 0, 2, 1],
      [2, 0, 1, 1, 0, 2],
    ]) {
      // Aba sobre os vértices da face 0-2-1: ficam três triângulos no mesmo
      // trio, dois num sentido e um no outro. Sai um par; o que sobra faz o
      // papel da face (pode ser a cópia, não a original).
      const limpa = limparMalha(comTriangulos(t, aba));
      expect(limpa.indices, String(aba)).toHaveLength(12);
      expect(malhaFechada(limpa), String(aba)).toBe(true);
      expect(volumeDaMalha(emTriangulos(limpa))).toBeCloseTo(1 / 6, 7);
    }
    // Triângulo repetido no mesmo sentido não é aba: fica, e a conferência acusa.
    const repetido = limparMalha(comTriangulos(t, [0, 1, 3]));
    expect(repetido.indices).toHaveLength(15);
    expect(malhaFechada(repetido)).toBe(false);
  });

  it("recusa malha com índice fora ou coordenada não finita", () => {
    const t = tetraedro();
    expect(() => limparMalha(comTriangulos(t, [0, 1, 7]))).toThrow(/malha inválida/);
    const p = t.posicoes.slice();
    p[4] = Number.NaN;
    expect(() => limparMalha({ posicoes: p, indices: t.indices })).toThrow(/malha inválida/);
  });
});

describe("limpeza na travessa (caso real)", () => {
  it("ponta esquerda da janela 233x144: o Manifold deixa uma aba; a limpeza tira e nada mais muda", async () => {
    const m = await carregarManifold();
    const g = geometriaDeReferencia("config_janela_233x144.json");
    const grupo = segmentosDaTravessa(g).grupos[0];
    if (grupo === undefined) throw new Error("sem grupo");
    const s = emPosicaoDeImpressao(
      travessa(m, camposDaTravessa(g), g.Ltseg, grupo.pontaEsq, grupo.pontaDir, grupo.estacoes),
    );
    try {
      const crua = extrairMalha(s);
      const limpa = malhaParaImprimir(s);
      // Por posição, a malha crua tem arestas com quatro faces; a limpa, não.
      expect(arestasAbertas(emTriangulos(crua))).toBeGreaterThan(0);
      expect(arestasAbertas(emTriangulos(limpa))).toBe(0);
      expect(crua.indices.length - limpa.indices.length).toBe(6);
      expect(volumeDaMalha(emTriangulos(limpa))).toBeCloseTo(volumeDaMalha(emTriangulos(crua)), 6);
      expect(Math.abs(volumeDaMalha(emTriangulos(limpa)) - s.volume()) / s.volume()).toBeLessThan(1e-6);
    } finally {
      s.delete();
    }
  });

  it("segmentos que o Blender deixou abertos (P19): a aplicação fecha, e o volume fica perto", async () => {
    const m = await carregarManifold();
    const diferencas: number[] = [];
    for (const variacao of lerReferenciaDePecas().variacoes) {
      for (const [arquivo, peca] of Object.entries(variacao.pecas)) {
        if (peca.abertas === 0) continue;
        const gv = geometriaDaVariacao(variacao);
        const grupo = segmentosDaTravessa(gv).grupos.find((x) => x.arquivo === arquivo);
        if (grupo === undefined) throw new Error(`grupo ausente: ${arquivo}`);
        const s = travessa(m, camposDaTravessa(gv), gv.Ltseg, grupo.pontaEsq, grupo.pontaDir, grupo.estacoes);
        try {
          expect(malhaFechada(malhaParaImprimir(s))).toBe(true);
          diferencas.push(Math.abs(s.volume() - peca.volume) / peca.volume);
        } finally {
          s.delete();
        }
      }
    }
    expect(diferencas).toHaveLength(5);
    // A malha aberta do Blender ainda mede quase o mesmo volume: o defeito é local.
    for (const d of diferencas) expect(d).toBeLessThan(1e-3);
  });
});
