/**
 * Corte transversal da montagem, sem DOM e sem Three.js: a seção das caixas
 * por um plano vertical perpendicular à largura (X constante). Ver D40.
 */
import type { Geometria } from "../nucleo/calcular";
import type { Caixa } from "./enquadramento";
import { caixasDaMontagem, poseAberta, poseFechada, poseRecolhida } from "./montagem";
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
    const [sx, sy, sz] = caixa.tamanho;
    const [cx, cy, cz] = caixa.centro;
    if (!(Math.abs(x - cx) <= sx / 2)) continue;
    const cos = Math.cos(caixa.giroX);
    const sen = Math.sin(caixa.giroX);
    const canto = (y: number, z: number): Ponto => [cy + y * cos - z * sen, cz + y * sen + z * cos];
    faces.push({
      tipo: caixa.tipo,
      objeto: caixa.objeto,
      cantos: [
        canto(-sy / 2, -sz / 2),
        canto(sy / 2, -sz / 2),
        canto(sy / 2, sz / 2),
        canto(-sy / 2, sz / 2),
      ],
    });
  }
  return faces;
}

/**
 * Posição X do plano: o centro do cabo guia da primeira estação que tem cabo;
 * sem cabo, o centro da primeira estação; sem estação, o meio do vão.
 */
export function planoDoCorte(g: Geometria): number {
  const comCabo = g.est.find(([, temCabo]) => temCabo);
  if (comCabo !== undefined) return comCabo[0] + g.dx_cabo;
  const primeira = g.est[0];
  if (primeira !== undefined) return primeira[0];
  return g.W / 2;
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
    for (const face of corteDaMontagem(caixasDaMontagem(g, pose), x)) {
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
