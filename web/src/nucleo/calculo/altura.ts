import type { Config } from "../config";
import type { GBase } from "./base";
import { ErroDeCalculo } from "./erros";
import type { GGuia } from "./guia";
import { divisaoInteira, graus } from "./python";
import type { GTravessa } from "./travessa";

/**
 * Parte 3b do `calcular()` do gerar.py (linhas 317 a 345): altura, número de
 * lâminas, suportes do perfil U e barras de perfil a comprar.
 */
export interface GAltura {
  /** altura da guia */
  Hg: number;
  /** fundo da travessa */
  z_tr: number;
  /** folga para a lâmina girar */
  meia: number;
  /** ferragem do cabo deitada no peitoril */
  z_ancora: number;
  /** eixo da lâmina inferior, baixada */
  z0: number;
  /** intervalos; são n + 1 lâminas */
  n: number;
  passo: number;
  sobrep: number;
  /** passagem de ar com lâminas horizontais */
  fresta: number;
  /** ângulo do sol, em graus, a partir do qual a luz passa */
  ang_sol: number;
  n_lam: number;
  /** suportes por guia e a altura de cada um */
  n_sup: number;
  sup_z: number[];
  /** barras de perfil U a comprar */
  barras: number;
  custo_perfil: number;
}

export function calcularAltura(c: Config, g: GBase & GGuia & GTravessa): GAltura {
  const Hg = g.H - g.folga_topo;
  const z_tr = Hg - g.tr_alt;
  const meia = g.wy * Math.sin(g.fech) + (g.tp / 2) * Math.cos(g.fech) + 3;
  const z_ancora = g.ncabos !== 0 ? 15.0 : 0.0;
  const z0 = meia + Math.max(g.lastro_esp, z_ancora);
  const passo_max = g.c * Math.sin(g.fech) - c.lamina.sobreposicao_min;
  const util = z_tr - meia - z0;
  if (passo_max < g.tp + 5) {
    throw new ErroDeCalculo(
      "sobreposicao_grande",
      "lamina.sobreposicao_min grande demais para a largura da lâmina.",
    );
  }
  if (util < 3 * passo_max) {
    throw new ErroDeCalculo("vao_baixo", "Vão baixo demais para este projeto.");
  }
  const n = Math.ceil(util / passo_max);
  const passo = util / n;
  const sobrep = g.c * Math.sin(g.fech) - passo;
  const fresta = passo - g.tp;
  const ang_sol = graus(Math.asin(Math.min(1.0, passo / g.c)));
  const n_lam = n + 1;

  // Suportes do perfil U: um embaixo, um logo abaixo da travessa, os demais entre eles.
  const z_baixo = 6.0;
  const z_cima = z_tr - 6 - g.sup_comp;
  if (z_cima - z_baixo < g.sup_comp + 20) {
    throw new ErroDeCalculo(
      "vao_baixo_para_suportes",
      "Vão baixo demais para os suportes da guia.",
    );
  }
  const n_sup = Math.max(2, Math.ceil((z_cima - z_baixo) / 450) + 1);
  const sup_z: number[] = [];
  for (let i = 0; i < n_sup; i++) sup_z.push(z_baixo + (i * (z_cima - z_baixo)) / (n_sup - 1));
  // Cada barra rende tantas guias quantas couberem inteiras (3 mm de serra); são duas guias.
  const guiasPorBarra = Math.trunc(divisaoInteira(g.barra_comp, Hg + 3));
  const barras = Math.ceil(2 / Math.max(1, guiasPorBarra));
  if (g.barra_comp < Hg) {
    throw new ErroDeCalculo(
      "barra_curta_para_guia",
      "guia.barra_comprimento menor que a altura da guia.",
    );
  }
  const custo_perfil = barras * g.preco_barra;

  return {
    Hg, z_tr, meia, z_ancora, z0, n, passo, sobrep, fresta, ang_sol, n_lam,
    n_sup, sup_z, barras, custo_perfil,
  };
}
