/**
 * Primitivas contra o que o Blender constrói com as funções do próprio
 * gerar.py (web/teste/gerar_referencia_primitivas.py). Ver D43.
 */
import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { describe, expect, it } from "vitest";
import { hashDoGerarPy, lerReferenciaDePrimitivas } from "../../teste/referencia";
import type { CasoDePrimitiva } from "../../teste/referencia";
import { emTriangulos, extrairMalha } from "./malha";
import { carregarManifold } from "./manifold";
import {
  EIXO_X,
  SEGMENTOS,
  caixa,
  cilindro,
  construir,
  cortar,
  oblongo,
  ortogonal,
  perfilU,
  prisma,
  torneado,
  tronco,
  unir,
} from "./primitivas";
import type { Escopo, Ponto2, Referencial, Vetor3 } from "./primitivas";
import { arestasAbertas, caixaDaMalha } from "./stl-leitura";

const REFERENCIA = lerReferenciaDePrimitivas();

/** O Blender guarda coordenadas em 32 bits; a referência tem 5 casas. */
const TOLERANCIA = 2e-4;

type Argumentos = Record<string, unknown>;
const numero = (a: Argumentos, k: string): number => a[k] as number;
const vetor = (a: Argumentos, k: string): Vetor3 => a[k] as Vetor3;

/** Constrói o caso com as primitivas da aplicação, a partir dos mesmos argumentos. */
function construirCaso(m: ManifoldToplevel, e: Escopo, caso: CasoDePrimitiva): Manifold {
  const a = caso.argumentos;
  switch (caso.tipo) {
    case "prisma": {
      const referencial: Referencial = {
        ...(a["origem"] === undefined ? {} : { origem: vetor(a, "origem") }),
        ...(a["eu"] === undefined ? {} : { eu: vetor(a, "eu") }),
        ...(a["ev"] === undefined ? {} : { ev: vetor(a, "ev") }),
        ...(a["ew"] === undefined ? {} : { ew: vetor(a, "ew") }),
      };
      return prisma(m, e, a["pts"] as Ponto2[], numero(a, "d0"), numero(a, "d1"), referencial);
    }
    case "caixa":
      return caixa(
        m,
        e,
        numero(a, "x0"),
        numero(a, "x1"),
        numero(a, "y0"),
        numero(a, "y1"),
        numero(a, "z0"),
        numero(a, "z1"),
      );
    case "tronco":
      return tronco(m, e, numero(a, "d0"), numero(a, "d1"), vetor(a, "p0"), vetor(a, "p1"));
    case "cilindro":
      return cilindro(
        m,
        e,
        numero(a, "diametro"),
        vetor(a, "p0"),
        vetor(a, "p1"),
        (a["lados"] as number | undefined) ?? SEGMENTOS,
      );
    case "torneado":
      return torneado(m, e, a["perfil"] as [number, number][]);
    case "oblongo":
      return oblongo(
        m,
        e,
        numero(a, "largura"),
        numero(a, "comprimento"),
        numero(a, "cx"),
        numero(a, "cy"),
        numero(a, "z0"),
        numero(a, "z1"),
        a["eixo"] as "x" | "y",
      );
    case "perfil_u_em_x":
      return prisma(
        m,
        e,
        perfilU(numero(a, "largura"), numero(a, "altura"), numero(a, "parede"), numero(a, "fundo")),
        0,
        numero(a, "comprimento"),
        EIXO_X,
      );
    case "caixa_menos_cilindros": {
      const c = a["caixa"] as [number, number, number, number, number, number];
      const furos = (a["furos"] as { diametro: number; p0: Vetor3; p1: Vetor3 }[]).map((f) =>
        cilindro(m, e, f.diametro, f.p0, f.p1),
      );
      return cortar(e, caixa(m, e, ...c), furos);
    }
    case "caixa_mais_tronco": {
      const c = a["caixa"] as [number, number, number, number, number, number];
      const t = a["tronco"] as { d0: number; d1: number; p0: Vetor3; p1: Vetor3 };
      return unir(e, caixa(m, e, ...c), tronco(m, e, t.d0, t.d1, t.p0, t.p1));
    }
    default:
      throw new Error(`tipo de caso desconhecido: ${caso.tipo}`);
  }
}

/** Vértices distintos da malha, com a mesma precisão da referência. */
function verticesDistintos(posicoes: Float32Array): [number, number, number][] {
  const vistos = new Map<string, [number, number, number]>();
  for (let i = 0; i < posicoes.length; i += 3) {
    const p: [number, number, number] = [posicoes[i]!, posicoes[i + 1]!, posicoes[i + 2]!];
    vistos.set(p.map((v) => (Math.round(v * 1e4) / 1e4 + 0).toFixed(4)).join(","), p);
  }
  return [...vistos.values()];
}

const distancia = (a: readonly number[], b: readonly number[]): number =>
  Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

describe("referência das primitivas", () => {
  it("é do gerar.py que está no projeto", () => {
    expect(REFERENCIA.sha256_gerar_py).toBe(hashDoGerarPy());
    expect(REFERENCIA.segmentos).toBe(SEGMENTOS);
    expect(REFERENCIA.casos.length).toBeGreaterThanOrEqual(30);
  });

  it("perfil em U tem os mesmos pontos, na mesma ordem", () => {
    const pontos = perfilU(...REFERENCIA.perfil_u.argumentos);
    expect(pontos).toHaveLength(REFERENCIA.perfil_u.pontos.length);
    pontos.forEach((p, i) => {
      expect(p[0]).toBeCloseTo(REFERENCIA.perfil_u.pontos[i]![0], 9);
      expect(p[1]).toBeCloseTo(REFERENCIA.perfil_u.pontos[i]![1], 9);
    });
  });
});

describe.each(REFERENCIA.casos.map((c) => [c.nome, c] as const))("%s", (_nome, caso) => {
  it("volume, caixa envolvente e malha fechada iguais aos do Blender", async () => {
    const m = await carregarManifold();
    const s = construir((e) => construirCaso(m, e, caso));
    try {
      expect(s.status()).toBe("NoError");
      expect(Math.abs(s.volume() - caso.volume)).toBeLessThan(1e-4 * Math.max(1, caso.volume));
      expect(Math.abs(s.surfaceArea() - caso.area)).toBeLessThan(1e-4 * Math.max(1, caso.area));
      const malha = extrairMalha(s);
      expect(arestasAbertas(emTriangulos(malha))).toBe(0);
      const c = caixaDaMalha(malha.posicoes);
      for (let i = 0; i < 3; i++) {
        expect(Math.abs(c.min[i]! - caso.min[i]!)).toBeLessThan(TOLERANCIA);
        expect(Math.abs(c.max[i]! - caso.max[i]!)).toBeLessThan(TOLERANCIA);
      }
    } finally {
      s.delete();
    }
  });

  // Nas booleanas as duas malhas dividem as faces de modo diferente; os vértices não têm de coincidir.
  it.skipIf(caso.tipo.startsWith("caixa_m"))("mesmos vértices do Blender", async () => {
    const m = await carregarManifold();
    const s = construir((e) => construirCaso(m, e, caso));
    try {
      const obtidos = verticesDistintos(extrairMalha(s).posicoes);
      for (const esperado of caso.vertices) {
        const maisPerto = Math.min(...obtidos.map((o) => distancia(o, esperado)));
        expect(maisPerto).toBeLessThan(TOLERANCIA);
      }
      const aMais = obtidos.filter(
        (o) => Math.min(...caso.vertices.map((v) => distancia(o, v))) >= TOLERANCIA,
      );
      if (caso.tipo === "torneado") {
        // A revolução do Manifold fecha as tampas com um vértice no eixo, em
        // cada ponta; o Blender usa um polígono só. Mesma superfície.
        expect(aMais).toHaveLength(2);
        for (const [x, y, z] of aMais) {
          expect(Math.hypot(x, y)).toBeLessThan(TOLERANCIA);
          expect([caso.min[2], caso.max[2]].some((zt) => Math.abs(z - zt) < TOLERANCIA)).toBe(true);
        }
      } else {
        expect(aMais).toHaveLength(0);
        expect(obtidos).toHaveLength(caso.vertices.length);
      }
    } finally {
      s.delete();
    }
  });
});

describe("ortogonal", () => {
  it("é perpendicular ao vetor e não nulo, em eixos, inclinados e empates", () => {
    const vetores: Vetor3[] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [-1, 0, 0],
      [0, -1, 0],
      [0, 0, -1],
      [3, 6, 9],
      [9, -2, 3],
      [2, -9, 3],
      [5, 5, 0],
      [0, 5, 5],
      [5, 0, 5],
      [5, 5, 5],
      [-5, 5, -5],
    ];
    for (const w of vetores) {
      const o = ortogonal(w);
      expect(Math.hypot(...o)).toBeGreaterThan(0);
      expect(Math.abs(o[0] * w[0] + o[1] * w[1] + o[2] * w[2])).toBeLessThan(1e-12);
    }
  });

  it("escolhe o eixo de partida pela maior componente, como o Blender", () => {
    expect(ortogonal([0, 0, 1])).toEqual([1, 1, -0]);
    expect(ortogonal([1, 0, 0])).toEqual([-0, 1, 1]);
    expect(ortogonal([0, 1, 0])).toEqual([1, -0, 1]);
  });
});
