import { describe, expect, it } from "vitest";
import { emTriangulos, extrairMalha } from "./malha";
import { carregarManifold } from "./manifold";
import {
  EIXO_X,
  Escopo,
  SEGMENTOS,
  caixa,
  cilindro,
  construir,
  contornoOblongo,
  cortar,
  oblongo,
  perfilU,
  prisma,
  torneado,
  tronco,
  unir,
} from "./primitivas";
import type { Ponto2 } from "./primitivas";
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

const QUADRADO: Ponto2[] = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
];

describe("prisma", () => {
  it("d0 e d1 em qualquer ordem dão o mesmo sólido", async () => {
    const m = await carregarManifold();
    const a = construir((e) => prisma(m, e, QUADRADO, 2, 7));
    const b = construir((e) => prisma(m, e, QUADRADO, 7, 2));
    try {
      expect(b.volume()).toBeCloseTo(a.volume(), 9);
      expect(caixaDaMalha(extrairMalha(b).posicoes)).toEqual(caixaDaMalha(extrairMalha(a).posicoes));
    } finally {
      a.delete();
      b.delete();
    }
  });

  it("referencial inclinado (não ortogonal) escala o volume pelo determinante", async () => {
    const m = await carregarManifold();
    const s = construir((e) =>
      prisma(m, e, QUADRADO, 0, 5, { eu: [2, 0, 0], ev: [1, 1, 0], ew: [0, 0, 3] }),
    );
    try {
      // 10 x 10 x 5 vezes o determinante (2 * 1 * 3).
      expect(s.volume()).toBeCloseTo(500 * 6, 6);
    } finally {
      s.delete();
    }
  });

  it("recusa contorno curto, sem área, com ponto repetido ou que se cruza", async () => {
    const m = await carregarManifold();
    const p = (pts: Ponto2[]) => () => construir((e) => prisma(m, e, pts, 0, 1));
    expect(p([[0, 0], [1, 0]])).toThrow(/3 pontos/);
    expect(p([[0, 0], [1, 0], [2, 0]])).toThrow(/cruzam|área/);
    expect(p([[0, 0], [0, 0], [1, 0], [1, 1]])).toThrow(/repetido/);
    // Gravata: os lados 0-1 e 2-3 se cruzam.
    expect(p([[0, 0], [10, 10], [10, 0], [0, 10]])).toThrow(/cruzam/);
    // Volta sobre o próprio lado.
    expect(p([[0, 0], [10, 0], [5, 0], [5, 5]])).toThrow(/cruzam/);
    expect(p([[0, 0], [Number.NaN, 0], [1, 1]])).toThrow(/inválida/);
  });

  it("recusa altura nula, número não finito e referencial achatado", async () => {
    const m = await carregarManifold();
    expect(() => construir((e) => prisma(m, e, QUADRADO, 3, 3))).toThrow(/iguais/);
    expect(() => construir((e) => prisma(m, e, QUADRADO, 0, Infinity))).toThrow(/inválida/);
    expect(() =>
      construir((e) => prisma(m, e, QUADRADO, 0, 1, { eu: [1, 0, 0], ev: [2, 0, 0] })),
    ).toThrow(/mesmo plano/);
    expect(() =>
      construir((e) => prisma(m, e, QUADRADO, 0, 1, { ...EIXO_X, origem: [0, Number.NaN, 0] })),
    ).toThrow(/inválida/);
  });
});

describe("tronco e cilindro", () => {
  it("o sentido de p0 para p1 não muda o volume", async () => {
    const m = await carregarManifold();
    const a = construir((e) => tronco(m, e, 10, 4, [1, 2, 3], [4, 8, 12]));
    const b = construir((e) => tronco(m, e, 4, 10, [4, 8, 12], [1, 2, 3]));
    try {
      expect(b.volume()).toBeCloseTo(a.volume(), 6);
      expect(a.genus()).toBe(0);
    } finally {
      a.delete();
      b.delete();
    }
  });

  it("recusa diâmetro não positivo, pontos iguais, lados inválidos e número não finito", async () => {
    const m = await carregarManifold();
    const t = (...args: Parameters<typeof tronco> extends [unknown, unknown, ...infer R] ? R : never) =>
      () => construir((e) => tronco(m, e, ...args));
    expect(t(0, 5, [0, 0, 0], [0, 0, 1])).toThrow(/positivo/);
    expect(t(5, -1, [0, 0, 0], [0, 0, 1])).toThrow(/positivo/);
    expect(t(5, 5, [1, 2, 3], [1, 2, 3])).toThrow(/coincidir/);
    expect(t(5, 5, [0, 0, 0], [0, 0, 1], 2)).toThrow(/lados/);
    expect(t(5, 5, [0, 0, 0], [0, 0, 1], 6.5)).toThrow(/lados/);
    expect(t(5, 5, [0, 0, 0], [0, Number.NaN, 1])).toThrow(/inválida/);
    expect(() => construir((e) => cilindro(m, e, Infinity, [0, 0, 0], [0, 0, 1]))).toThrow(/inválida/);
  });
});

describe("oblongo e perfil em U", () => {
  it("o contorno do oblongo tem 26 pontos e as medidas pedidas, nos dois eixos", () => {
    for (const eixo of ["x", "y"] as const) {
      const pts = contornoOblongo(4, 14, 30, -8, eixo);
      expect(pts).toHaveLength(26);
      const us = pts.map(([u]) => u);
      const vs = pts.map(([, v]) => v);
      const largura = Math.max(...us) - Math.min(...us);
      const altura = Math.max(...vs) - Math.min(...vs);
      expect(eixo === "x" ? largura : altura).toBeCloseTo(14, 9);
      expect(eixo === "x" ? altura : largura).toBeCloseTo(4, 9);
      expect((Math.max(...us) + Math.min(...us)) / 2).toBeCloseTo(30, 9);
      expect((Math.max(...vs) + Math.min(...vs)) / 2).toBeCloseTo(-8, 9);
    }
  });

  it("oblongo com comprimento igual à largura é recusado (seria um furo redondo)", async () => {
    const m = await carregarManifold();
    expect(() => construir((e) => oblongo(m, e, 6, 6, 0, 0, 0, 1))).toThrow(/maior/);
  });

  it("recusa medidas inválidas", () => {
    expect(() => contornoOblongo(0, 5, 0, 0)).toThrow(/positiva/);
    expect(() => contornoOblongo(6, 5, 0, 0)).toThrow(/maior/);
    expect(() => contornoOblongo(4, 8, Number.NaN, 0)).toThrow(/inválida/);
    expect(() => contornoOblongo(4, 8, 0, 0, "z" as "x")).toThrow(/eixo/);
    expect(() => perfilU(20, 8, 10, 2)).toThrow(/paredes/);
    expect(() => perfilU(20, 8, 2, 8)).toThrow(/fundo/);
    expect(() => perfilU(20, 0, 2, 1)).toThrow(/positivas/);
    expect(() => perfilU(20, 8, 2, Number.NaN)).toThrow(/inválida/);
  });
});

describe("unir e cortar com lista", () => {
  it("lista dá o mesmo que aplicar um por vez; lista vazia devolve a base", async () => {
    const m = await carregarManifold();
    const s = construir((e) => {
      const base = caixa(m, e, 0, 40, -10, 10, 0, 10);
      expect(cortar(e, base, [])).toBe(base);
      expect(unir(e, base, [])).toBe(base);
      return cortar(e, base, [
        cilindro(m, e, 4, [10, 0, -1], [10, 0, 11]),
        cilindro(m, e, 4, [30, 0, -1], [30, 0, 11]),
      ]);
    });
    const t = construir((e) => {
      const base = caixa(m, e, 0, 40, -10, 10, 0, 10);
      const um = cortar(e, base, cilindro(m, e, 4, [10, 0, -1], [10, 0, 11]));
      return cortar(e, um, cilindro(m, e, 4, [30, 0, -1], [30, 0, 11]));
    });
    try {
      expect(s.genus()).toBe(2);
      expect(s.volume()).toBeCloseTo(t.volume(), 9);
      expect(s.volume()).toBeCloseTo(40 * 20 * 10 - 2 * areaPoligono(SEGMENTOS, 2) * 10, 3);
    } finally {
      s.delete();
      t.delete();
    }
  });
});

describe("memória das primitivas novas", () => {
  it("construir e apagar muitas vezes não acumula memória do WASM", async () => {
    const m = await carregarManifold();
    const mb = (): number => process.memoryUsage().external / 1_048_576;
    const peca = (): void => {
      const s = construir((e) => {
        const base = prisma(m, e, perfilU(20, 8, 2, 2), 0, 60, EIXO_X);
        const furos = [
          oblongo(m, e, 4.5, 12.5, 30, 0, -1, 9),
          cilindro(m, e, 3, [10, -11, 4], [10, 11, 4]),
          tronco(m, e, 6, 3, [50, 0, -1], [50, 0, 3]),
        ];
        return unir(e, cortar(e, base, furos), cilindro(m, e, 5, [1, 2, 3], [4, 8, 12]));
      });
      s.delete();
    };
    for (let i = 0; i < 50; i++) peca();
    const antes = mb();
    for (let i = 0; i < 400; i++) peca();
    expect(mb() - antes).toBeLessThan(20);
  }, 60_000);

  it("libera os intermediários quando uma primitiva nova recusa a entrada", async () => {
    const m = await carregarManifold();
    const mb = (): number => process.memoryUsage().external / 1_048_576;
    const tentar = (): void => {
      expect(() =>
        construir((e) => {
          prisma(m, e, QUADRADO, 0, 5, EIXO_X);
          cilindro(m, e, 5, [0, 0, 0], [3, 4, 5]);
          return oblongo(m, e, 6, 2, 0, 0, 0, 1);
        }),
      ).toThrow(/maior/);
    };
    for (let i = 0; i < 100; i++) tentar();
    const antes = mb();
    for (let i = 0; i < 5_000; i++) tentar();
    expect(mb() - antes).toBeLessThan(20);
  });
});
