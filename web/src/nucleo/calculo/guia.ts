import type { Config } from "../config";
import type { GBase } from "./base";
import { ErroDeCalculo } from "./erros";
import type { Contexto } from "./erros";
import { fixo } from "./python";

/**
 * Parte 2a do `calcular()` do gerar.py (linhas 207 a 249): perfil U da guia,
 * pino no canal, suporte impresso e fixação na parede.
 */
export interface GGuia {
  /** perfil U: largura, altura e parede */
  u_larg: number;
  u_alt: number;
  u_par: number;
  barra_comp: number;
  preco_barra: number;
  /** profundidade e largura internas do canal */
  canal: number;
  canal_larg: number;
  /** folga do pino no canal, por lado */
  folga_pino: number;
  /** da face da ponteira até a boca do canal, na temperatura média */
  folga_p: number;
  /** pino dentro do canal, no frio */
  engate_min: number;
  /** ponta do pino dentro do canal, no calor */
  ponta_max: number;

  /** suporte: parede e fundo */
  g_parede: number;
  g_fundo: number;
  /** quanto do perfil entra no suporte */
  sup_bolso: number;
  bolso_larg: number;
  g_larg: number;
  g_alt: number;
  sup_comp: number;
  /** ressalto da porca de pressão */
  ressalto: number;

  /** afastamento nominal entre parede e suporte */
  afast: number;
  d_parede: number;
  d_pressao: number;
  porca_chave: number;
  porca_alt: number;
  /** ressalto redondo da porca, ao lado do bolso */
  boss: number;
  /** linha dos parafusos, nas abas do suporte */
  yf: number;
  /** largura da base do suporte */
  g_base: number;
  sapata_esp: number;
  afast_min: number;
}

export function calcularGuia(c: Config, g: GBase, ctx: Contexto): GGuia {
  // Guia: perfil U de alumínio do varejo, com a boca para o centro do vão.
  const gu = c.guia;
  const u_larg = gu.perfil_largura;
  const u_alt = gu.perfil_altura;
  const u_par = gu.perfil_parede;
  const canal = u_alt - u_par;
  const canal_larg = u_larg - 2 * u_par;
  const folga_pino = (canal_larg - g.pino) / 2;
  if (folga_pino < 0.25) {
    throw new ErroDeCalculo(
      "pino_justo_no_perfil",
      `ponteira.pino_diametro deve ser no máximo ${fixo(canal_larg - 0.5, 1)} para este perfil U.`,
      { diametro_maximo: canal_larg - 0.5 },
    );
  }
  if (folga_pino > 1.0) {
    ctx.avisos.push({
      codigo: "pino_folgado_no_perfil",
      mensagem:
        `Pino com ${fixo(folga_pino, 1)} mm de folga por lado no perfil U: vai bater com vento. ` +
        "Aumente ponteira.pino_diametro.",
      valores: { folga: folga_pino },
    });
  }
  const folga_p = 1.5 + g.dilat / 2;
  const engate_min = g.pino_comp - folga_p - g.dilat / 2;
  const ponta_max = g.pino_comp - folga_p + g.dilat / 2;
  if (engate_min < 5) {
    throw new ErroDeCalculo(
      "pino_curto_para_dilatacao",
      `ponteira.pino_comprimento deve ser pelo menos ${Math.ceil(5 + folga_p + g.dilat / 2)}: ` +
        "com a dilatação da lâmina o pino sairia do canal no frio.",
      { comprimento_minimo: Math.ceil(5 + folga_p + g.dilat / 2) },
    );
  }
  if (ponta_max > canal - 3.5) {
    throw new ErroDeCalculo(
      "pino_encosta_no_fundo",
      "guia.perfil_altura pequena: no calor o pino encostaria no parafuso do fundo do canal.",
    );
  }

  // Suporte impresso que abraça o perfil U e leva os parafusos de parede e de pressão.
  const g_parede = gu.suporte_parede;
  const g_fundo = gu.suporte_fundo;
  const sup_bolso = Math.min(12.0, u_alt - 6);
  const bolso_larg = u_larg + 2 * g.folga;
  const g_larg = bolso_larg + 2 * g_parede;
  const g_alt = g_fundo + sup_bolso;
  const sup_comp = 44.0;
  const ressalto = 4.0;

  const fx = c.fixacao;
  const afast = fx.afastamento_nominal;
  const porca_chave = fx.porca_chave;
  const porca_alt = fx.porca_altura;
  const boss = porca_chave + 6;
  const yf = g_larg / 2 + boss / 2 - 1;
  const g_base = 2 * (yf + boss / 2 + 0.5);
  const sapata_esp = 3.0;
  const afast_min = sapata_esp + 0.5;
  if (afast < afast_min + 1) {
    throw new ErroDeCalculo(
      "afastamento_pequeno",
      `fixacao.afastamento_nominal deve ser pelo menos ${fixo(afast_min + 1, 1)}.`,
      { afastamento_minimo: afast_min + 1 },
    );
  }
  if (porca_alt + 0.3 > g_fundo + ressalto - 2) {
    throw new ErroDeCalculo(
      "porca_alta_para_suporte",
      "Porca de pressão alta demais para guia.suporte_fundo.",
    );
  }

  return {
    u_larg, u_alt, u_par,
    barra_comp: gu.barra_comprimento,
    preco_barra: gu.preco_barra,
    canal, canal_larg, folga_pino, folga_p, engate_min, ponta_max,
    g_parede, g_fundo, sup_bolso, bolso_larg, g_larg, g_alt, sup_comp, ressalto,
    afast,
    d_parede: fx.parafuso_parede_diametro,
    d_pressao: fx.parafuso_pressao_diametro,
    porca_chave, porca_alt, boss, yf, g_base, sapata_esp, afast_min,
  };
}
