/**
 * Montagem simplificada: a persiana como lista de caixas, a partir de `g`.
 * Sem DOM e sem Three.js. Mesmas contas de `montar()` do gerar.py; eixos da
 * montagem: X = largura do vão, Y = profundidade (+Y = interior), Z = altura.
 * Ver D38.
 */
import type { Geometria } from "../nucleo/calcular";
import type { Caixa, Vetor } from "./enquadramento";

export type TipoDeCaixa =
  | "forro"
  | "ponteira"
  | "passador"
  | "suporte"
  | "travessa"
  | "perfil"
  | "cabo";

export interface CaixaDaMontagem {
  readonly tipo: TipoDeCaixa;
  /** Índice, dentro do tipo, da peça real a que a caixa pertence (uma peça pode ter duas caixas). */
  readonly objeto: number;
  /** Tamanho em X, Y e Z antes do giro. */
  readonly tamanho: Vetor;
  /** Centro da caixa na montagem. O giro é em torno do eixo X que passa por ele. */
  readonly centro: Vetor;
  /** Giro em torno de X, em radianos (inclinação da lâmina). */
  readonly giroX: number;
}

/** Posição das lâminas: inclinação e quanto a de baixo já subiu. */
export interface Pose {
  /** Radianos; 0 = lâminas abertas (horizontais), `g.fech` = fechadas. */
  readonly angulo: number;
  /** Subida da lâmina de baixo, em mm; 0 = baixada, `g.subida` = recolhida. */
  readonly subida: number;
}

/** Cores de `montar()` do gerar.py (RGB de 0 a 1). */
export const CORES: Readonly<Record<TipoDeCaixa, Vetor>> = {
  forro: [0.93, 0.93, 0.9],
  ponteira: [0.25, 0.45, 0.7],
  passador: [0.25, 0.45, 0.7],
  suporte: [0.15, 0.3, 0.5],
  travessa: [0.8, 0.5, 0.2],
  perfil: [0.7, 0.72, 0.75],
  cabo: [0.8, 0.2, 0.2],
};

export function poseFechada(g: Geometria): Pose {
  return { angulo: g.fech, subida: 0 };
}

export function poseAberta(): Pose {
  return { angulo: 0, subida: 0 };
}

export function poseRecolhida(g: Geometria): Pose {
  return { angulo: 0, subida: g.subida };
}

function preso(valor: number, minimo: number, maximo: number): number {
  if (!Number.isFinite(valor)) return minimo;
  return Math.min(maximo, Math.max(minimo, valor));
}

/**
 * Altura do eixo da lâmina `i` (0 = a de baixo): fica onde está até a pilha
 * que sobe encostar nela, e daí em diante sobe junto.
 */
export function alturaDaLamina(g: Geometria, i: number, subida: number): number {
  return Math.max(g.z0 + i * g.passo, g.z0 + subida + i * g.passo_pilha);
}

/** Caixa de `x0` a `x1`, `y0` a `y1`, `z0` a `z1`, sem giro. */
function fixa(
  tipo: TipoDeCaixa,
  objeto: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
): CaixaDaMontagem {
  return {
    tipo,
    objeto,
    tamanho: [x1 - x0, y1 - y0, z1 - z0],
    centro: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
    giroX: 0,
  };
}

/**
 * Caixa presa a uma lâmina: centrada no eixo dela (Y = 0, Z = altura da
 * lâmina), de `x0` a `x1`, com a largura e a espessura dadas.
 */
function naLamina(
  tipo: TipoDeCaixa,
  objeto: number,
  x0: number,
  x1: number,
  largura: number,
  espessura: number,
  z: number,
  angulo: number,
): CaixaDaMontagem {
  return {
    tipo,
    objeto,
    tamanho: [x1 - x0, largura, espessura],
    centro: [(x0 + x1) / 2, 0, z],
    giroX: angulo,
  };
}

/** Todas as caixas da persiana montada, na pose dada. */
export function caixasDaMontagem(g: Geometria, pose: Pose): CaixaDaMontagem[] {
  const angulo = preso(pose.angulo, 0, g.fech);
  const subida = preso(pose.subida, 0, g.subida);
  const caixas: CaixaDaMontagem[] = [];

  // Perfis U e suportes: encostados nos batentes, de pé.
  const xPerfil = g.afast + g.g_fundo;
  caixas.push(
    fixa("perfil", 0, xPerfil, xPerfil + g.u_alt, -g.u_larg / 2, g.u_larg / 2, 0, g.Hg),
    fixa("perfil", 1, g.W - xPerfil - g.u_alt, g.W - xPerfil, -g.u_larg / 2, g.u_larg / 2, 0, g.Hg),
  );
  let suporte = 0;
  for (const lado of [0, 1]) {
    // Do batente para dentro: base (larga) e corpo (abraça o perfil).
    const x = (a: number, b: number): [number, number] =>
      lado === 0 ? [g.afast + a, g.afast + b] : [g.W - g.afast - b, g.W - g.afast - a];
    for (const z of g.sup_z) {
      caixas.push(
        fixa("suporte", suporte, ...x(0, g.g_fundo), -g.g_base / 2, g.g_base / 2, z, z + g.sup_comp),
        fixa("suporte", suporte, ...x(g.g_fundo, g.g_alt), -g.g_larg / 2, g.g_larg / 2, z, z + g.sup_comp),
      );
      suporte += 1;
    }
  }

  // Travessa: a calha de cada segmento.
  for (let k = 0; k < g.nt; k++) {
    const x = g.xtr0 + k * g.Ltseg;
    caixas.push(
      fixa(
        "travessa",
        k,
        x,
        x + g.Ltseg,
        g.Y0 - g.tr_parede,
        g.Y1 + g.tr_parede,
        g.z_tr,
        g.z_tr + g.tr_alt,
      ),
    );
  }

  // Cabos tensionados, do peitoril à verga.
  let cabo = 0;
  for (const [x, temCabo] of g.est) {
    if (!temCabo) continue;
    const xc = x + g.dx_cabo;
    const r = g.cabo / 2;
    caixas.push(fixa("cabo", cabo, xc - r, xc + r, g.y_cabo - r, g.y_cabo + r, 0, g.H));
    cabo += 1;
  }

  // Lâminas, de baixo para cima: tira, duas ponteiras e um passador por estação.
  const larguraPonteira = 2 * g.wp;
  let ponteira = 0;
  let passador = 0;
  for (let i = 0; i < g.n_lam; i++) {
    const z = alturaDaLamina(g, i, subida);
    const xTira = g.xe + g.pf + 0.5;
    caixas.push(naLamina("forro", i, xTira, xTira + g.Lf, g.c, g.t, z, angulo));
    for (const [face, sentido] of [
      [g.xe, 1],
      [g.xd, -1],
    ] as const) {
      // Corpo da face para dentro da lâmina; pino para fora, dentro do perfil U.
      const corpo = [face, face + sentido * g.hb_p].sort((a, b) => a - b) as [number, number];
      const pino = [face, face - sentido * g.pino_comp].sort((a, b) => a - b) as [number, number];
      caixas.push(
        naLamina("ponteira", ponteira, ...corpo, larguraPonteira, g.tp, z, angulo),
        naLamina("ponteira", ponteira, ...pino, g.pino, g.pino, z, angulo),
      );
      ponteira += 1;
    }
    for (const [x] of g.est) {
      caixas.push(
        naLamina(
          "passador",
          passador,
          x - g.anel / 2,
          x - g.anel / 2 + g.pass_comp,
          2 * g.wy,
          g.tp,
          z,
          angulo,
        ),
      );
      passador += 1;
    }
  }
  return caixas;
}

/** Caixa alinhada aos eixos que contém a caixa girada. */
export function envolventeDaCaixa(caixa: CaixaDaMontagem): Caixa {
  const [sx, sy, sz] = caixa.tamanho;
  const c = Math.abs(Math.cos(caixa.giroX));
  const s = Math.abs(Math.sin(caixa.giroX));
  // Giro em torno de X: Y e Z se misturam; X não muda.
  const meio: Vetor = [sx / 2, (sy * c + sz * s) / 2, (sy * s + sz * c) / 2];
  const [x, y, z] = caixa.centro;
  return {
    min: [x - meio[0], y - meio[1], z - meio[2]],
    max: [x + meio[0], y + meio[1], z + meio[2]],
  };
}

/** Caixa alinhada aos eixos que contém todas; `undefined` para lista vazia. */
export function envolvente(caixas: readonly CaixaDaMontagem[]): Caixa | undefined {
  if (caixas.length === 0) return undefined;
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const caixa of caixas) {
    const e = envolventeDaCaixa(caixa);
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i]!, e.min[i]!);
      max[i] = Math.max(max[i]!, e.max[i]!);
    }
  }
  return { min, max };
}

/**
 * Caixa que contém a montagem em qualquer pose (união de fechada, aberta e
 * recolhida). Serve para enquadrar: não muda enquanto as lâminas se movem.
 */
export function volumeDaMontagem(g: Geometria): Caixa {
  const caixa = envolvente([
    ...caixasDaMontagem(g, poseFechada(g)),
    ...caixasDaMontagem(g, poseAberta()),
    ...caixasDaMontagem(g, poseRecolhida(g)),
  ]);
  if (caixa === undefined) throw new Error("montagem sem caixas");
  return caixa;
}
