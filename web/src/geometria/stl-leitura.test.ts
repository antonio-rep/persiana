import { describe, expect, it } from "vitest";
import {
  areaDaMalha,
  arestasAbertas,
  caixaDaMalha,
  lerStlBinario,
  volumeDaMalha,
} from "./stl-leitura";

/** Tetraedro com vértices na origem e em 1 sobre cada eixo: volume 1/6. */
const TETRAEDRO = [
  [0, 0, 0, 0, 1, 0, 1, 0, 0],
  [0, 0, 0, 1, 0, 0, 0, 0, 1],
  [0, 0, 0, 0, 0, 1, 0, 1, 0],
  [1, 0, 0, 0, 1, 0, 0, 0, 1],
];

function montarStl(triangulos: number[][], declarados = triangulos.length): Uint8Array {
  const bytes = new Uint8Array(84 + triangulos.length * 50);
  const vista = new DataView(bytes.buffer);
  vista.setUint32(80, declarados, true);
  triangulos.forEach((tri, t) => {
    tri.forEach((valor, k) => {
      vista.setFloat32(84 + t * 50 + 12 + k * 4, valor, true);
    });
  });
  return bytes;
}

describe("lerStlBinario", () => {
  it("lê triângulos e mede volume, área, caixa e fechamento", () => {
    const malha = lerStlBinario(montarStl(TETRAEDRO));
    expect(malha.triangulos).toBe(4);
    expect(volumeDaMalha(malha.posicoes)).toBeCloseTo(1 / 6, 6);
    expect(areaDaMalha(malha.posicoes)).toBeCloseTo(1.5 + Math.sqrt(3) / 2, 6);
    expect(caixaDaMalha(malha.posicoes)).toEqual({ min: [0, 0, 0], max: [1, 1, 1] });
    expect(arestasAbertas(malha.posicoes)).toBe(0);
  });

  it("acusa malha aberta", () => {
    const malha = lerStlBinario(montarStl(TETRAEDRO.slice(0, 3)));
    expect(arestasAbertas(malha.posicoes)).toBe(3);
  });

  it("lê a partir de uma vista deslocada do buffer", () => {
    const stl = montarStl(TETRAEDRO);
    const maior = new Uint8Array(stl.length + 7);
    maior.set(stl, 7);
    const malha = lerStlBinario(maior.subarray(7));
    expect(volumeDaMalha(malha.posicoes)).toBeCloseTo(1 / 6, 6);
  });

  it("recusa arquivo curto, tamanho incoerente, contagem absurda e coordenada inválida", () => {
    expect(() => lerStlBinario(new Uint8Array(10))).toThrow(/curto/);
    expect(() => lerStlBinario(montarStl(TETRAEDRO, 5))).toThrow(/cabeçalho pede/);
    expect(() => lerStlBinario(montarStl([], 4_000_000_000))).toThrow(/limite/);
    const ruim = TETRAEDRO.map((t) => [...t]);
    ruim[2]![4] = Number.NaN;
    expect(() => lerStlBinario(montarStl(ruim))).toThrow(/inválida/);
  });

  it("caixaDaMalha recusa malha vazia", () => {
    expect(() => caixaDaMalha([])).toThrow(/vazia/);
  });
});
