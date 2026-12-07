import { describe, expect, it } from "vitest";
import { lerConfigDeReferencia } from "../../teste/referencia";
import { calcular } from "../nucleo/calcular";
import type { Geometria } from "../nucleo/calcular";
import { validarConfig } from "../nucleo/validacao";
import { poseEm } from "./animacao";
import { corteDaMontagem, planoDoCorte, volumeDoCorte } from "./corte";
import type { FaceDoCorte, Ponto } from "./corte";
import { caixasDaMontagem, poseAberta, poseFechada, poseRecolhida } from "./montagem";
import type { CaixaDaMontagem } from "./montagem";

const ARQUIVOS = ["config.json", "config_janela_233x144.json"] as const;

function geometriaDe(arquivo: (typeof ARQUIVOS)[number]): Geometria {
  const validada = validarConfig(lerConfigDeReferencia(arquivo));
  if (!validada.ok) throw new Error("config de referência inválida");
  const r = calcular(validada.config);
  if (!r.ok) throw new Error(`cálculo parou em ${r.erro.codigo}`);
  return r.g;
}

function caixa(parcial: Partial<CaixaDaMontagem>): CaixaDaMontagem {
  return { tipo: "forro", objeto: 0, tamanho: [10, 4, 2], centro: [0, 0, 0], giroX: 0, ...parcial };
}

/** Área com sinal (positiva = anti-horário com Y para a direita e Z para cima). */
function area(cantos: readonly Ponto[]): number {
  let soma = 0;
  cantos.forEach(([y, z], i) => {
    const [y2, z2] = cantos[(i + 1) % cantos.length]!;
    soma += y * z2 - y2 * z;
  });
  return soma / 2;
}

const distancia = (a: Ponto, b: Ponto): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

function deTipo(faces: readonly FaceDoCorte[], tipo: FaceDoCorte["tipo"]): FaceDoCorte[] {
  return faces.filter((f) => f.tipo === tipo);
}

describe("corteDaMontagem", () => {
  it("caixa sem giro vira o retângulo largura × espessura no centro dela", () => {
    const [face] = corteDaMontagem([caixa({ centro: [5, 7, 20], tipo: "travessa", objeto: 3 })], 5);
    expect(face).toEqual({
      tipo: "travessa",
      objeto: 3,
      cantos: [
        [5, 19],
        [9, 19],
        [9, 21],
        [5, 21],
      ],
    });
  });

  it("gira os cantos em torno de X como a caixa (regra da mão direita)", () => {
    // Um quarto de volta: o que era largura em Y vira altura em Z.
    const [face] = corteDaMontagem([caixa({ giroX: Math.PI / 2, centro: [0, 1, 10] })], 0);
    const esperado: Ponto[] = [
      [2, 8],
      [2, 12],
      [0, 12],
      [0, 8],
    ];
    face!.cantos.forEach(([y, z], i) => {
      expect(y).toBeCloseTo(esperado[i]![0], 12);
      expect(z).toBeCloseTo(esperado[i]![1], 12);
    });
  });

  it("mantém lados, área e sentido anti-horário em qualquer giro", () => {
    for (const giroX of [0, 0.3, 1.1, -0.7, Math.PI, 2.5]) {
      const [face] = corteDaMontagem([caixa({ giroX, centro: [0, -3, 40] })], 1);
      const c = face!.cantos;
      expect(distancia(c[0], c[1])).toBeCloseTo(4, 12);
      expect(distancia(c[1], c[2])).toBeCloseTo(2, 12);
      expect(distancia(c[2], c[3])).toBeCloseTo(4, 12);
      expect(distancia(c[3], c[0])).toBeCloseTo(2, 12);
      expect(area(c)).toBeCloseTo(8, 12);
      // O centro do retângulo é o da caixa.
      expect((c[0][0] + c[2][0]) / 2).toBeCloseTo(-3, 12);
      expect((c[0][1] + c[2][1]) / 2).toBeCloseTo(40, 12);
    }
  });

  it("só corta caixa que o plano atravessa; as faces da caixa contam", () => {
    const c = caixa({ centro: [100, 0, 0] });
    expect(corteDaMontagem([c], 95)).toHaveLength(1);
    expect(corteDaMontagem([c], 105)).toHaveLength(1);
    expect(corteDaMontagem([c], 94.999)).toHaveLength(0);
    expect(corteDaMontagem([c], 105.001)).toHaveLength(0);
  });

  it("preserva a ordem das caixas e não corta nada com plano inválido ou lista vazia", () => {
    const caixas = [
      caixa({ objeto: 1 }),
      caixa({ objeto: 2, centro: [50, 0, 0] }),
      caixa({ objeto: 3, tipo: "cabo" }),
    ];
    expect(corteDaMontagem(caixas, 0).map((f) => f.objeto)).toEqual([1, 3]);
    expect(corteDaMontagem(caixas, Number.NaN)).toEqual([]);
    expect(corteDaMontagem(caixas, Infinity)).toEqual([]);
    expect(corteDaMontagem([], 0)).toEqual([]);
  });
});

describe("planoDoCorte", () => {
  it("passa pelo centro do cabo da primeira estação com cabo", () => {
    for (const arquivo of ARQUIVOS) {
      const g = geometriaDe(arquivo);
      expect(g.ncabos).toBeGreaterThan(0);
      const comCabo = g.est.find(([, tem]) => tem)!;
      expect(planoDoCorte(g)).toBe(comCabo[0] + g.dx_cabo);
    }
  });

  it("sem cabo usa a primeira estação; sem estação, o meio do vão", () => {
    const g = geometriaDe("config.json");
    const semCabo: Geometria = { ...g, est: g.est.map(([x]) => [x, false]) };
    expect(planoDoCorte(semCabo)).toBe(g.est[0]![0]);
    expect(planoDoCorte({ ...g, est: [] })).toBe(g.W / 2);
  });
});

describe("corte das janelas de referência", () => {
  for (const arquivo of ARQUIVOS) {
    const g = geometriaDe(arquivo);
    const x = planoDoCorte(g);
    const poses = [
      ["fechada", poseFechada(g)],
      ["aberta", poseAberta()],
      ["recolhida", poseRecolhida(g)],
    ] as const;

    for (const [nome, pose] of poses) {
      it(`${arquivo}, ${nome}: cada lâmina com tira e passador, um cabo e a travessa`, () => {
        const faces = corteDaMontagem(caixasDaMontagem(g, pose), x);
        const forro = deTipo(faces, "forro");
        expect(forro).toHaveLength(g.n_lam);
        expect(forro.map((f) => f.objeto)).toEqual([...Array(g.n_lam).keys()]);
        for (const f of forro) expect(area(f.cantos)).toBeCloseTo(g.c * g.t, 6);

        const passadores = deTipo(faces, "passador");
        expect(passadores).toHaveLength(g.n_lam);
        for (const f of passadores) expect(area(f.cantos)).toBeCloseTo(2 * g.wy * g.tp, 6);

        const cabos = deTipo(faces, "cabo");
        expect(cabos).toHaveLength(1);
        // O plano corta o cabo ao comprido: diâmetro por altura do vão.
        expect(area(cabos[0]!.cantos)).toBeCloseTo(g.cabo * g.H, 6);
        const zs = cabos[0]!.cantos.map(([, z]) => z);
        expect(Math.min(...zs)).toBe(0);
        expect(Math.max(...zs)).toBe(g.H);

        const travessas = deTipo(faces, "travessa");
        expect(travessas.length).toBeGreaterThanOrEqual(1);
        for (const f of travessas) {
          expect(Math.min(...f.cantos.map(([, z]) => z))).toBeCloseTo(g.z_tr, 9);
        }

        // Perfis, suportes e ponteiras ficam nos batentes, fora do plano.
        expect(deTipo(faces, "perfil")).toHaveLength(0);
        expect(deTipo(faces, "suporte")).toHaveLength(0);
        expect(deTipo(faces, "ponteira")).toHaveLength(0);
      });
    }

    it(`${arquivo}: fechada, a tira fica inclinada do ângulo de fechamento`, () => {
      const [tira] = deTipo(corteDaMontagem(caixasDaMontagem(g, poseFechada(g)), x), "forro");
      const [a, b] = tira!.cantos;
      expect(Math.atan2(b[1] - a[1], b[0] - a[0])).toBeCloseTo(g.fech, 9);
    });

    it(`${arquivo}: o volume contém o corte em qualquer instante e não tem espessura`, () => {
      const volume = volumeDoCorte(g);
      expect(volume.min[0]).toBe(x);
      expect(volume.max[0]).toBe(x);
      expect(volume.min[2]).toBe(0);
      expect(volume.max[2]).toBe(g.H);
      // Girando, o retângulo passa um pouco da própria largura (meia diagonal).
      const folga =
        Math.max(Math.hypot(g.c, g.t) - g.c, Math.hypot(2 * g.wy, g.tp) - 2 * g.wy) / 2 + 1e-9;
      for (let k = 0; k <= 200; k++) {
        for (const face of corteDaMontagem(caixasDaMontagem(g, poseEm(g, k / 200)), x)) {
          for (const [y, z] of face.cantos) {
            expect(y).toBeGreaterThanOrEqual(volume.min[1] - folga);
            expect(y).toBeLessThanOrEqual(volume.max[1] + folga);
            expect(z).toBeGreaterThanOrEqual(volume.min[2] - folga);
            expect(z).toBeLessThanOrEqual(volume.max[2] + folga);
          }
        }
      }
    });
  }

  it("sem faces no plano, o volume acusa em vez de devolver caixa inválida", () => {
    const g = geometriaDe("config.json");
    // Plano fora de tudo: estação inventada muito além do vão, e nenhuma lâmina.
    const vazio: Geometria = { ...g, est: [[1e9, false]], n_lam: 0 };
    expect(() => volumeDoCorte(vazio)).toThrow("corte sem faces");
  });
});
