import { describe, expect, it } from "vitest";
import { emTriangulos, extrairMalha } from "./malha";
import { carregarManifold } from "./manifold";
import { Escopo, SEGMENTOS, caixa, construir, cortar, torneado } from "./primitivas";
import { arestasAbertas, caixaDaMalha } from "./stl-leitura";

/** Área do polígono regular de n lados inscrito no círculo de raio r. */
function areaPoligono(n: number, r: number): number {
  return (n / 2) * r * r * Math.sin((2 * Math.PI) / n);
}

describe("Escopo e construir", () => {
  it("libera tudo menos o resultado", () => {
    const apagados: string[] = [];
    const falso = (nome: string) => ({ delete: () => void apagados.push(nome) });
    const e = new Escopo();
    const a = e.guardar(falso("a"));
    e.guardar(falso("b"));
    e.liberar(a);
    expect(apagados).toEqual(["b"]);
    e.liberar();
    expect(apagados).toEqual(["b"]); // lista já esvaziada: nada é liberado duas vezes
  });

  it("libera os demais mesmo que um delete() falhe, e relança a falha", () => {
    const apagados: string[] = [];
    const e = new Escopo();
    e.guardar({
      delete: () => {
        throw new Error("falhou");
      },
    });
    e.guardar({ delete: () => void apagados.push("b") });
    expect(() => e.liberar()).toThrow("falhou");
    expect(apagados).toEqual(["b"]);
  });

  it("libera os intermediários quando a construção lança", async () => {
    const m = await carregarManifold();
    const mb = (): number => process.memoryUsage().external / 1_048_576;
    const tentar = (): void => {
      expect(() =>
        construir((e) => {
          caixa(m, e, 0, 10, 0, 10, 0, 10);
          torneado(m, e, [
            [8, 0],
            [8, 20],
          ]);
          throw new Error("no meio");
        }),
      ).toThrow("no meio");
    };
    for (let i = 0; i < 100; i++) tentar();
    const antes = mb();
    for (let i = 0; i < 5_000; i++) tentar();
    expect(mb() - antes).toBeLessThan(20);
  });
});

describe("caixa", () => {
  it("fica entre os cantos pedidos", async () => {
    const m = await carregarManifold();
    const s = construir((e) => caixa(m, e, -2, 3, 1, 4, -5, -1));
    try {
      expect(s.volume()).toBeCloseTo(5 * 3 * 4, 6);
      const c = caixaDaMalha(extrairMalha(s).posicoes);
      expect(c.min).toEqual([-2, 1, -5]);
      expect(c.max).toEqual([3, 4, -1]);
    } finally {
      s.delete();
    }
  });

  it("recusa medidas invertidas, nulas ou não finitas", async () => {
    const m = await carregarManifold();
    expect(() => construir((e) => caixa(m, e, 1, 0, 0, 1, 0, 1))).toThrow(/maior/);
    expect(() => construir((e) => caixa(m, e, 0, 1, 0, 0, 0, 1))).toThrow(/maior/);
    expect(() => construir((e) => caixa(m, e, 0, Number.NaN, 0, 1, 0, 1))).toThrow(/inválida/);
  });
});

describe("torneado", () => {
  it("cilindro: prisma de 48 lados com primeiro vértice sobre +X", async () => {
    const m = await carregarManifold();
    const s = construir((e) =>
      torneado(m, e, [
        [10, 2],
        [10, 7],
      ]),
    );
    try {
      expect(s.volume()).toBeCloseTo(areaPoligono(SEGMENTOS, 5) * 5, 3);
      expect(s.genus()).toBe(0);
      const malha = extrairMalha(s);
      expect(arestasAbertas(emTriangulos(malha))).toBe(0);
      const c = caixaDaMalha(malha.posicoes);
      // 48 lados: há vértices exatamente sobre os 4 eixos.
      expect(c.min[0]).toBeCloseTo(-5, 5);
      expect(c.max[0]).toBeCloseTo(5, 5);
      expect(c.min[1]).toBeCloseTo(-5, 5);
      expect(c.max[1]).toBeCloseTo(5, 5);
      expect(c.min[2]).toBeCloseTo(2, 6);
      expect(c.max[2]).toBeCloseTo(7, 6);
    } finally {
      s.delete();
    }
  });

  it("tronco de cone tem o volume do tronco de pirâmide", async () => {
    const m = await carregarManifold();
    const s = construir((e) =>
      torneado(m, e, [
        [10, 0],
        [4, 6],
      ]),
    );
    try {
      const a0 = areaPoligono(SEGMENTOS, 5);
      const a1 = areaPoligono(SEGMENTOS, 2);
      expect(s.volume()).toBeCloseTo((6 / 3) * (a0 + a1 + Math.sqrt(a0 * a1)), 3);
    } finally {
      s.delete();
    }
  });

  it("recusa perfil curto, z não crescente, diâmetro não positivo e lados inválidos", async () => {
    const m = await carregarManifold();
    const t = (perfil: [number, number][], lados?: number) => () =>
      construir((e) => torneado(m, e, perfil, lados));
    expect(t([[5, 0]])).toThrow(/2 pontos/);
    expect(t([[5, 1], [5, 1]])).toThrow(/crescente/);
    expect(t([[0, 0], [5, 1]])).toThrow(/positivo/);
    expect(t([[5, 0], [5, 1]], 2)).toThrow(/lados/);
    expect(t([[5, 0], [5, 1]], 4.5)).toThrow(/lados/);
  });
});

describe("cortar", () => {
  it("furo cilíndrico passante: gênero 1 e volume descontado", async () => {
    const m = await carregarManifold();
    const s = construir((e) =>
      cortar(
        e,
        caixa(m, e, -10, 10, -10, 10, 0, 5),
        torneado(m, e, [
          [6, -1],
          [6, 6],
        ]),
      ),
    );
    try {
      expect(s.genus()).toBe(1);
      expect(s.volume()).toBeCloseTo(20 * 20 * 5 - areaPoligono(SEGMENTOS, 3) * 5, 3);
    } finally {
      s.delete();
    }
  });
});
