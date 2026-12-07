import type { GBase } from "./base";
import { ErroDeCalculo } from "./erros";
import type { GGuia } from "./guia";
import { fixo } from "./python";
import type { GTravessa } from "./travessa";

/** Estação: X da fenda dos cordões de espaçamento e se tem cabo guia. */
export type Estacao = readonly [x: number, cabo: boolean];

/**
 * Parte 3a do `calcular()` do gerar.py (linhas 289 a 315): largura e
 * estações. Afastamento, suporte e perfil U nas duas paredes; a lâmina vai de
 * canal a canal.
 */
export interface GLargura {
  /** costas do perfil U esquerdo */
  x0: number;
  /** boca do perfil U esquerdo (`canal` é a profundidade interna) */
  boca: number;
  /** distância entre apoios contra o vento */
  Wm: number;
  /** lâmina montada, entre faces das ponteiras */
  Lp: number;
  /** comprimento de corte da tira de forro */
  Lf: number;
  /** comprimento da travessa */
  Lt: number;
  /** face da ponteira esquerda e direita */
  xe: number;
  xd: number;
  /** início da travessa */
  xtr0: number;
  /** da ponta da lâmina até a primeira estação */
  balanco: number;
  /** estações em X do vão */
  est: Estacao[];
  /** o que cada estação ocupa na travessa, antes e depois */
  pe: number;
  pd: number;
  /** estações em X da travessa */
  est_local: Estacao[];
}

export function calcularLargura(g: GBase & GGuia & GTravessa): GLargura {
  const x0 = g.afast + g.g_fundo;
  const boca = x0 + g.u_alt;
  const interno = g.W - 2 * x0;
  const Wm = interno / g.m;
  const Lp = g.W - 2 * boca - 2 * g.folga_p;
  const Lf = Lp - 2 * g.pf - 1.0;
  const Lt = g.W - 2 * boca - 2 * g.tr_folga_ponta;
  const xe = boca + g.folga_p;
  const xd = g.W - xe;
  const xtr0 = boca + g.tr_folga_ponta;
  const balanco = 120.0;
  if (Lf < 2 * balanco + 150) {
    throw new ErroDeCalculo("vao_estreito", "Vão estreito demais para este projeto.");
  }
  if (Lf + 3 > g.regua_comp) {
    throw new ErroDeCalculo(
      "lamina_maior_que_regua",
      `A lâmina inteira (${fixo(Lf, 0)} mm) não cabe na régua de forro; ` +
        "confira lamina.regua_comprimento.",
      { comprimento_da_lamina: Lf },
    );
  }

  const est: Estacao[] = [[xe + balanco, false]];
  for (let k = 1; k < g.m; k++) est.push([x0 + k * Wm - g.dx_cabo, true]);
  est.push([xd - balanco, false]);
  const pe = 15.5;
  const pd = g.dx_cabo + 7.0;
  for (let i = 0; i + 1 < est.length; i++) {
    if (est[i + 1]![0] - est[i]![0] < pe + pd + 20) {
      throw new ErroDeCalculo(
        "estacoes_proximas",
        "Estações próximas demais; reduza vao.cabos.",
      );
    }
  }
  const est_local: Estacao[] = est.map(([x, cabo]) => [x - xtr0, cabo]);
  const primeira = est_local[0]![0];
  const ultima = est_local[est_local.length - 1]![0];
  if (primeira - pe < g.tr_bloco + 20 || ultima + pd > Lt - g.tr_bloco - 1) {
    throw new ErroDeCalculo(
      "vao_estreito_para_estacoes_das_pontas",
      "Vão estreito demais para as estações das pontas.",
    );
  }

  return { x0, boca, Wm, Lp, Lf, Lt, xe, xd, xtr0, balanco, est, pe, pd, est_local };
}
