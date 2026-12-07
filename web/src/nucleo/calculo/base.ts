import type { Config } from "../config";
import { ErroDeCalculo } from "./erros";
import { radianos } from "./python";

/**
 * Parte 1 do `calcular()` do gerar.py (linhas 144 a 205): dados gerais,
 * lâmina, cordões, cabo, ponteira e passador.
 *
 * Os nomes dos campos são os mesmos de `g` no Python, para a conferência ser
 * direta. Medidas em mm, salvo indicação.
 */
export interface GBase {
  nome: string;
  /** largura, altura e profundidade do vão */
  W: number;
  H: number;
  D: number;
  /** cabos tensionados intermediários */
  ncabos: number;
  /** vãos entre apoios contra o vento (ncabos + 1) */
  m: number;
  mesa: number;
  /** comprimento máximo de peça impressa */
  lmax: number;
  /** densidade do filamento, g/cm³ */
  dens: number;
  preco_kg: number;
  /** casca da impressão */
  casca: number;
  /** preenchimento, de 0 a 1 */
  infill: number;
  /** perda de filamento, de 0 a 1 */
  perda: number;
  /** folga de encaixe */
  folga: number;
  /** Pa */
  pressao_vento: number;

  /** largura e espessura da lâmina */
  c: number;
  t: number;
  /** casca do forro e massa por área (kg/m²) */
  forro_casca: number;
  forro_m2: number;
  /** módulo de elasticidade do forro, MPa */
  E: number;
  /** ângulo da lâmina fechada, em radianos */
  fech: number;
  regua_larg: number;
  regua_comp: number;
  reguas_caixa: number;
  preco_caixa: number;
  /** variação de comprimento da lâmina entre frio e sol pleno */
  dilat: number;

  /** diâmetros dos cordões de espaçamento e de elevação */
  cord_esp: number;
  cord_elev: number;
  /** diâmetro do cabo guia e tensão (N) */
  cabo: number;
  tensao: number;

  /** ponteira: parede, fundo, bolso */
  pp: number;
  pf: number;
  bolso: number;
  pino: number;
  pino_comp: number;
  /** folga lateral da tira no bolso */
  fw: number;
  /** espessura externa de ponteira e passador */
  tp: number;
  /** comprimento do corpo da ponteira */
  hb_p: number;
  /** meia largura externa da ponteira */
  wp: number;
  /** passo das lâminas empilhadas */
  passo_pilha: number;

  /** passador */
  orelha: number;
  /** meia largura externa do passador (raio de giro) */
  wy: number;
  /** profundidade da fenda do cordão */
  entalhe: number;
  /** distância do eixo da lâmina à linha do cordão de espaçamento */
  r_cord: number;
  anel: number;
  /** cordão de elevação e cabo ficam a +/- isto do eixo da lâmina */
  desvio: number;
  y_cord: number;
  y_cabo: number;
  /** largura dos rasgos, ao longo da lâmina */
  rasgo_cord: number;
  rasgo_cabo: number;
  /** posição dos rasgos a partir da fenda dos cordões de espaçamento */
  dx_cord: number;
  dx_cabo: number;
  /** comprimento do passador */
  pass_comp: number;
}

export function calcularBase(c: Config): GBase {
  const W = c.vao.largura;
  const H = c.vao.altura;
  const D = c.vao.profundidade;
  const ncabos = c.vao.cabos;
  const m = ncabos + 1;
  const mesa = c.impressora.mesa;
  const lmax = c.impressora.comprimento_max_peca;
  if (lmax > mesa - 10) {
    throw new ErroDeCalculo(
      "lmax_maior_que_mesa",
      "impressora.comprimento_max_peca deve ser no máximo mesa - 10.",
    );
  }
  const dens = c.material.densidade_g_cm3;
  const preco_kg = c.material.preco_kg;
  const casca = c.impressora.casca_mm;
  const infill = c.impressora.preenchimento_percentual / 100;
  const perda = c.impressora.perda_percentual / 100;
  const folga = c.folgas.encaixe;
  const pressao_vento = c.vento.pressao_pa;

  const la = c.lamina;
  const largura = la.largura; // g.c
  const t = la.espessura;
  const forro_casca = la.casca_mm;
  const forro_m2 = la.massa_kg_m2;
  const E = la.modulo_elasticidade_mpa;
  const fech = radianos(la.angulo_fechada_graus);
  if (forro_casca * 2 >= t) {
    throw new ErroDeCalculo(
      "casca_do_forro_grossa",
      "lamina.casca_mm deve ser menor que metade de lamina.espessura.",
    );
  }
  // Quanto a lâmina inteira cresce e encolhe entre o dia mais frio e o sol pleno.
  const dilat = ((la.dilatacao_mm_m_c * W) / 1000) * la.variacao_temperatura_c;

  const cord_esp = c.cordoes.espacamento_diametro;
  const cord_elev = c.cordoes.elevacao_diametro;
  const cabo = c.cabo.diametro;
  const tensao = c.cabo.tensao_n;

  // Ponteira: luva que fecha os alvéolos da ponta da tira, com pino no eixo.
  const po = c.ponteira;
  const pp = po.parede;
  const pf = po.fundo;
  const bolso = po.bolso;
  const pino = po.pino_diametro;
  const pino_comp = po.pino_comprimento;
  const fw = 0.3;
  const tp = t + 2 * folga + 2 * pp;
  const hb_p = pf + bolso;
  const wp = largura / 2 + fw + pp;
  if (pino > tp - 1) {
    throw new ErroDeCalculo(
      "pino_grosso_para_ponteira",
      "ponteira.pino_diametro deve ser pelo menos 1 mm menor que a espessura da ponteira.",
    );
  }
  const passo_pilha = tp + c.folgas.pilha;

  // Passador: anel colado na tira em cada estação. As orelhas recebem os
  // cordões de espaçamento; duas placas levam os rasgos do cordão de
  // elevação e do cabo guia.
  const orelha = c.passador.orelha;
  const wy = largura / 2 + fw + orelha;
  const entalhe = orelha - 1;
  const r_cord = wy - entalhe + cord_esp / 2;
  const anel = 10.0;
  const desvio = 3.5;
  const y_cord = desvio;
  const y_cabo = -desvio;
  const rasgo_cord = cord_elev + 1.2 + dilat / 2;
  const rasgo_cabo = cabo + 1.0 + dilat / 2;
  const dx_cord = 2.8 + rasgo_cord / 2;
  const dx_cabo = dx_cord + rasgo_cord / 2 + 1.8 + rasgo_cabo / 2;
  const pass_comp = anel / 2 + dx_cabo + rasgo_cabo / 2 + 2.5;

  return {
    nome: c.nome,
    W, H, D, ncabos, m, mesa, lmax, dens, preco_kg, casca, infill, perda, folga,
    pressao_vento,
    c: largura, t, forro_casca, forro_m2, E, fech,
    regua_larg: la.regua_largura,
    regua_comp: la.regua_comprimento,
    reguas_caixa: la.reguas_por_caixa,
    preco_caixa: la.preco_caixa,
    dilat,
    cord_esp, cord_elev, cabo, tensao,
    pp, pf, bolso, pino, pino_comp, fw, tp, hb_p, wp, passo_pilha,
    orelha, wy, entalhe, r_cord, anel, desvio, y_cord, y_cabo,
    rasgo_cord, rasgo_cabo, dx_cord, dx_cabo, pass_comp,
  };
}
