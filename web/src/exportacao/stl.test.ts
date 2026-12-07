import { describe, expect, it } from "vitest";
import { lerStlDeReferencia } from "../../teste/referencia";
import type { MalhaIndexada } from "../geometria/malha";
import { carregarManifold } from "../geometria/manifold";
import { gerarPeca } from "../geometria/pecas";
import { calcular } from "../nucleo/calcular";
import type { Geometria } from "../nucleo/calcular";
import { CONFIG_PADRAO } from "../nucleo/config-padrao";

function geometriaPadrao(): Geometria {
  const r = calcular(CONFIG_PADRAO);
  if (!r.ok) throw new Error(r.erro.mensagem);
  return r.g;
}
import {
  areaDaMalha,
  arestasAbertas,
  caixaDaMalha,
  lerStlBinario,
  volumeDaMalha,
} from "../geometria/stl-leitura";
import { gravarStlBinario, tamanhoStl } from "./stl";

/** Tetraedro com normais para fora, deslocado da origem. */
const TETRAEDRO: MalhaIndexada = {
  posicoes: new Float32Array([10, 20, 5, 12, 20, 5, 10, 24, 5, 10, 20, 11]),
  indices: new Uint32Array([0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3]),
};

function normalDoTriangulo(bytes: Uint8Array, t: number): number[] {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const base = 84 + t * 50;
  return [0, 4, 8].map((d) => vista.getFloat32(base + d, true));
}

describe("gravarStlBinario: formato", () => {
  it("cabeçalho, contagem e tamanho", () => {
    const bytes = gravarStlBinario(TETRAEDRO);
    expect(bytes.byteLength).toBe(84 + 4 * 50);
    expect(tamanhoStl(4)).toBe(bytes.byteLength);
    const cabecalho = new TextDecoder("ascii").decode(bytes.subarray(0, 80));
    expect(cabecalho).toBe("persiana-3d".padEnd(80, " "));
    // Cabeçalho não pode começar com "solid": leitores confundem com STL de texto.
    expect(cabecalho.startsWith("solid")).toBe(false);
    expect(new DataView(bytes.buffer).getUint32(80, true)).toBe(4);
  });

  it("atributo de cada triângulo fica zerado", () => {
    const bytes = gravarStlBinario(TETRAEDRO);
    for (let t = 0; t < 4; t++) {
      expect(bytes[84 + t * 50 + 48]).toBe(0);
      expect(bytes[84 + t * 50 + 49]).toBe(0);
    }
  });

  it("normais unitárias e apontando para fora", () => {
    const bytes = gravarStlBinario(TETRAEDRO);
    // Primeiro triângulo é a base (z constante): normal para baixo.
    const base = normalDoTriangulo(bytes, 0);
    expect(base[0]).toBeCloseTo(0, 6);
    expect(base[1]).toBeCloseTo(0, 6);
    expect(base[2]).toBeCloseTo(-1, 6);
    for (let t = 0; t < 4; t++) {
      const n = normalDoTriangulo(bytes, t);
      expect(Math.hypot(n[0]!, n[1]!, n[2]!)).toBeCloseTo(1, 5);
    }
  });

  it("triângulo degenerado recebe normal nula, sem NaN", () => {
    const malha: MalhaIndexada = {
      posicoes: new Float32Array([0, 0, 0, 1, 0, 0, 2, 0, 0]),
      indices: new Uint32Array([0, 1, 2]),
    };
    const bytes = gravarStlBinario(malha);
    expect(normalDoTriangulo(bytes, 0)).toEqual([0, 0, 0]);
  });
});

describe("gravarStlBinario: posição da peça", () => {
  it("por padrão centra em XY e apoia em Z = 0", () => {
    const lido = lerStlBinario(gravarStlBinario(TETRAEDRO));
    const c = caixaDaMalha(lido.posicoes);
    expect(c.min).toEqual([-1, -2, 0]);
    expect(c.max).toEqual([1, 2, 6]);
  });

  it("com pousarNaMesa: false mantém as coordenadas", () => {
    const lido = lerStlBinario(gravarStlBinario(TETRAEDRO, { pousarNaMesa: false }));
    const c = caixaDaMalha(lido.posicoes);
    expect(c.min).toEqual([10, 20, 5]);
    expect(c.max).toEqual([12, 24, 11]);
  });

  it("vértice não usado por triângulo não desloca a peça", () => {
    const comSobra: MalhaIndexada = {
      posicoes: new Float32Array([...TETRAEDRO.posicoes, 1000, 1000, -1000]),
      indices: TETRAEDRO.indices,
    };
    const c = caixaDaMalha(lerStlBinario(gravarStlBinario(comSobra)).posicoes);
    expect(c.min).toEqual([-1, -2, 0]);
  });

  it("não altera a malha de entrada", () => {
    const antes = TETRAEDRO.posicoes.slice();
    gravarStlBinario(TETRAEDRO);
    expect(TETRAEDRO.posicoes).toEqual(antes);
  });
});

describe("gravarStlBinario: entradas recusadas", () => {
  it("índice fora da malha", () => {
    const ruim: MalhaIndexada = {
      posicoes: new Float32Array(9),
      indices: new Uint32Array([0, 1, 3]),
    };
    expect(() => gravarStlBinario(ruim)).toThrow(/inválida/);
  });

  it("coordenada não finita", () => {
    const ruim: MalhaIndexada = {
      posicoes: new Float32Array([0, 0, 0, 1, 0, 0, 0, Number.NaN, 0]),
      indices: new Uint32Array([0, 1, 2]),
    };
    expect(() => gravarStlBinario(ruim)).toThrow(/inválida/);
  });

  it("malha sem triângulos", () => {
    const vazia: MalhaIndexada = {
      posicoes: new Float32Array(9),
      indices: new Uint32Array(0),
    };
    expect(() => gravarStlBinario(vazia)).toThrow(/sem triângulos/);
  });
});

describe("ponteira exportada: igual à referência do gerar.py", () => {
  it("ida e volta: volume, área, caixa e malha fechada", async () => {
    const m = await carregarManifold();
    const peca = gerarPeca(m, "ponteira", geometriaPadrao());
    const bytes = gravarStlBinario(peca);
    expect(bytes.byteLength).toBe(tamanhoStl(peca.indices.length / 3));

    const lido = lerStlBinario(bytes);
    const ref = lerStlDeReferencia("janela_233x144", "ponteira");

    expect(arestasAbertas(lido.posicoes)).toBe(0);
    expect(
      Math.abs(volumeDaMalha(lido.posicoes) - volumeDaMalha(ref.posicoes)),
    ).toBeLessThan(0.01);
    expect(
      Math.abs(areaDaMalha(lido.posicoes) - areaDaMalha(ref.posicoes)),
    ).toBeLessThan(0.01);

    const c = caixaDaMalha(lido.posicoes);
    const cRef = caixaDaMalha(ref.posicoes);
    for (let eixo = 0; eixo < 3; eixo++) {
      expect(c.min[eixo]).toBeCloseTo(cRef.min[eixo]!, 4);
      expect(c.max[eixo]).toBeCloseTo(cRef.max[eixo]!, 4);
    }
    // Pousada na mesa: centrada em X e Y, base em Z = 0.
    expect(c.min[0]! + c.max[0]!).toBeCloseTo(0, 4);
    expect(c.min[1]! + c.max[1]!).toBeCloseTo(0, 4);
    expect(c.min[2]).toBe(0);
  });

  it("normais gravadas apontam para fora: fluxo das normais dá o volume", async () => {
    // Volume = (1/3) * soma de (centro da face . normal) * área. Só fecha se
    // todas as normais estiverem para fora e coerentes com os vértices.
    const m = await carregarManifold();
    const bytes = gravarStlBinario(gerarPeca(m, "ponteira", geometriaPadrao()));
    const lido = lerStlBinario(bytes);
    let fluxo = 0;
    for (let t = 0; t < lido.triangulos; t++) {
      const n = normalDoTriangulo(bytes, t);
      const tri = lido.posicoes.subarray(t * 9, t * 9 + 9);
      const centro = [0, 1, 2].map((e) => (tri[e]! + tri[e + 3]! + tri[e + 6]!) / 3);
      fluxo +=
        (centro[0]! * n[0]! + centro[1]! * n[1]! + centro[2]! * n[2]!) *
        areaDaMalha(tri);
    }
    expect(fluxo / 3).toBeCloseTo(volumeDaMalha(lido.posicoes), 1);
  });
});
