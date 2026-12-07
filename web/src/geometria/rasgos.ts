/**
 * Contas dos rasgos do passador (cordão de elevação e cabo guia), sem
 * geometria: servem ao `passador` no worker e ao diagnóstico na página.
 */
import type { GBase } from "../nucleo/calculo/base";

/** Trecho [início, fim] ao longo da largura da lâmina, em mm a partir do eixo. */
export type Faixa = readonly [number, number];

/** Posições em que o gerar.py amostra o giro da lâmina, de aberta a fechada. */
const PASSOS_DO_GIRO = 40;

/**
 * Trecho da largura da lâmina que uma linha vertical varre numa das faces
 * (`faixa_rasgo` do gerar.py).
 *
 * A linha (cordão ou cabo) fica parada a `y0` do eixo enquanto a lâmina gira
 * de aberta até fechada. `sinal` escolhe a face: +1 a de cima, -1 a de baixo.
 * Cobre da casca do forro até a face externa do passador, com 0,5 mm de sobra
 * em cada ponta.
 */
export function faixaDoRasgo(
  g: Pick<GBase, "t" | "tp" | "forro_casca" | "fech">,
  y0: number,
  raio: number,
  sinal: 1 | -1,
): Faixa {
  const alturas = [g.t / 2 - g.forro_casca, g.tp / 2];
  let minimo = Infinity;
  let maximo = -Infinity;
  for (let i = 0; i <= PASSOS_DO_GIRO; i++) {
    const ang = (g.fech * i) / PASSOS_DO_GIRO;
    const cos = Math.cos(ang);
    for (const h of alturas) {
      const centro = (y0 + sinal * h * Math.sin(ang)) / cos;
      minimo = Math.min(minimo, centro - raio / cos);
      maximo = Math.max(maximo, centro + raio / cos);
    }
  }
  return [minimo - 0.5, maximo + 0.5];
}

/** Rasgos e placa de uma das faces do passador. */
export interface FaceDoPassador {
  /** +1 a face de cima (Y positivo na impressão), -1 a de baixo. */
  sinal: 1 | -1;
  /** rasgo do cordão de elevação */
  cordao: Faixa;
  /** rasgo do cabo guia */
  cabo: Faixa;
  /** placa que sobra acima do anel: os dois rasgos mais 3 mm de cada lado */
  placa: Faixa;
}

/** Campos de `g` que definem os rasgos do passador. */
export type CamposDosRasgos = Pick<
  GBase,
  "c" | "fw" | "t" | "tp" | "forro_casca" | "fech" | "y_cord" | "y_cabo" | "cord_elev" | "cabo"
>;

export const RECUSA_DOS_RASGOS =
  "lâmina estreita demais para os rasgos do cordão de elevação e do cabo";

export type RasgosDoPassador =
  | { ok: true; faces: readonly [FaceDoPassador, FaceDoPassador]; foraEsq: number; foraDir: number }
  | { ok: false; mensagem: string };

/**
 * Faixas dos rasgos e placas das duas faces, ou a recusa que o `passador()`
 * do gerar.py dá quando a placa não cabe na largura da lâmina. Só contas, sem
 * geometria: a página usa para acusar o problema.
 */
export function rasgosDoPassador(
  g: CamposDosRasgos,
): RasgosDoPassador {
  const bx = g.c / 2 + g.fw;
  const face = (sinal: 1 | -1): FaceDoPassador | undefined => {
    const cordao = faixaDoRasgo(g, g.y_cord, g.cord_elev / 2, sinal);
    const cabo = faixaDoRasgo(g, g.y_cabo, g.cabo / 2, sinal);
    const placa: Faixa = [Math.min(cordao[0], cabo[0]) - 3, Math.max(cordao[1], cabo[1]) + 3];
    // Negado de propósito: placa com número não finito também é recusada.
    if (!(placa[0] >= -bx + 2 && placa[1] <= bx - 2)) return undefined;
    return { sinal, cordao, cabo, placa };
  };
  const cima = face(1);
  const baixo = face(-1);
  if (cima === undefined || baixo === undefined) {
    return { ok: false, mensagem: RECUSA_DOS_RASGOS };
  }
  return {
    ok: true,
    faces: [cima, baixo],
    foraEsq: Math.min(cima.placa[0], baixo.placa[0]),
    foraDir: Math.max(cima.placa[1], baixo.placa[1]),
  };
}
