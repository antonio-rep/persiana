/**
 * Corte transversal da montagem, sem DOM e sem Three.js: a seção das caixas
 * por um plano vertical perpendicular à largura (X constante). Ver D40.
 */
import type { Geometria } from "../nucleo/calcular";
import type { Caixa } from "./enquadramento";
import { caixasDaMontagem, ehCordao, poseAberta, poseFechada, poseRecolhida } from "./montagem";
import type { CaixaDaMontagem, TipoDeCaixa } from "./montagem";

/** Ponto no plano do corte: profundidade (Y, + = interior) e altura (Z). */
export type Ponto = readonly [number, number];

/** Seção de uma caixa: retângulo, girado como a caixa. */
export interface FaceDoCorte {
  readonly tipo: TipoDeCaixa;
  /** Mesma peça real da caixa cortada. */
  readonly objeto: number;
  /** Cantos em volta do retângulo, no sentido anti-horário para quem olha de +X. */
  readonly cantos: readonly [Ponto, Ponto, Ponto, Ponto];
}

/**
 * Seção de cada caixa que o plano `x` atravessa (faces da caixa incluídas), na
 * ordem das caixas. As caixas giram só em torno de X, então a seção é o
 * retângulo largura × espessura da caixa, com o mesmo giro e o mesmo centro.
 */
export function corteDaMontagem(caixas: readonly CaixaDaMontagem[], x: number): FaceDoCorte[] {
  if (!Number.isFinite(x)) return [];
  const faces: FaceDoCorte[] = [];
  for (const caixa of caixas) {
    if (!(Math.abs(x - caixa.centro[0]) <= caixa.tamanho[0] / 2)) continue;
    faces.push(secao(caixa));
  }
  return faces;
}

/** Retângulo largura × espessura da caixa, com o giro e o centro dela, visto de +X. */
function secao(caixa: CaixaDaMontagem): FaceDoCorte {
  const [, sy, sz] = caixa.tamanho;
  const [, cy, cz] = caixa.centro;
  const cos = Math.cos(caixa.giroX);
  const sen = Math.sin(caixa.giroX);
  const canto = (y: number, z: number): Ponto => [cy + y * cos - z * sen, cz + y * sen + z * cos];
  return {
    tipo: caixa.tipo,
    objeto: caixa.objeto,
    cantos: [
      canto(-sy / 2, -sz / 2),
      canto(sy / 2, -sz / 2),
      canto(sy / 2, sz / 2),
      canto(-sy / 2, sz / 2),
    ],
  };
}

/**
 * Estação cortada: a primeira que tem cabo guia; sem cabo, a primeira;
 * `undefined` se não há estação.
 */
export function estacaoDoCorte(g: Geometria): readonly [number, boolean] | undefined {
  return g.est.find(([, temCabo]) => temCabo) ?? g.est[0];
}

/**
 * Posição X do plano: o centro do cabo guia da estação cortada; sem cabo, o
 * centro da estação; sem estação, o meio do vão.
 */
export function planoDoCorte(g: Geometria): number {
  const estacao = estacaoDoCorte(g);
  if (estacao === undefined) return g.W / 2;
  return estacao[1] ? estacao[0] + g.dx_cabo : estacao[0];
}

/**
 * Corte da estação (D41): a seção exata das peças pelo plano do corte, mais os
 * cordões da mesma estação projetados nele. Os cordões passam a poucos
 * milímetros do plano, ao longo do passador; sem a projeção ficariam de fora.
 * `caixas` são as de `caixasDaMontagem(g, pose)`.
 */
export function corteDaEstacao(g: Geometria, caixas: readonly CaixaDaMontagem[]): FaceDoCorte[] {
  const faces = corteDaMontagem(
    caixas.filter((c) => !ehCordao(c.tipo)),
    planoDoCorte(g),
  );
  const estacao = estacaoDoCorte(g);
  if (estacao === undefined) return faces;
  // Trecho da lâmina que o passador da estação ocupa.
  const de = estacao[0] - g.anel / 2;
  const ate = de + g.pass_comp;
  for (const caixa of caixas) {
    if (!ehCordao(caixa.tipo)) continue;
    const x = caixa.centro[0];
    if (x >= de && x <= ate) faces.push(secao(caixa));
  }
  return faces;
}

/**
 * Caixa que contém o corte em qualquer pose (união das seções nas poses
 * fechada, aberta e recolhida), sem espessura em X. Serve para enquadrar.
 */
export function volumeDoCorte(g: Geometria): Caixa {
  const x = planoDoCorte(g);
  let y0 = Infinity;
  let y1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const pose of [poseFechada(g), poseAberta(), poseRecolhida(g)]) {
    for (const face of corteDaEstacao(g, caixasDaMontagem(g, pose))) {
      for (const [y, z] of face.cantos) {
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
      }
    }
  }
  if (!(y0 <= y1 && z0 <= z1)) throw new Error("corte sem faces");
  return { min: [x, y0, z0], max: [x, y1, z1] };
}
