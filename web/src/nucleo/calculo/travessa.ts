import type { Config } from "../config";
import type { GBase } from "./base";
import { ErroDeCalculo } from "./erros";
import type { GGuia } from "./guia";
import { radianos } from "./python";

/**
 * Parte 2b do `calcular()` do gerar.py (linhas 251 a 287): travessa (calha
 * superior), tambores do eixo de inclinação, roldanas e lastro.
 *
 * Do lado externo ficam eixo e tambores; do lado interno, o corredor dos
 * cordões de elevação com as roldanas.
 */
export interface GTravessa {
  tr_alt: number;
  tr_parede: number;
  folga_topo: number;
  /** diâmetro do eixo de inclinação */
  eixo: number;
  /** mancal maciço do eixo */
  tr_bloco: number;
  /** espessura do espalhador, que sobe acima do fundo */
  tr_piso: number;
  tr_folga_ponta: number;
  /** língua que entra no canal do perfil U */
  tr_lingua: number;
  lingua_larg: number;
  z_lingua: number;
  /** tambor: núcleo e flange */
  tamb_nucleo: number;
  tamb_flange: number;
  z_eixo: number;
  /** roldana: largura, flange e fundo do sulco */
  rold_larg: number;
  rold_flange: number;
  rold_sulco: number;
  /** raio da linha de centro do cordão na roldana */
  r_rold: number;
  z_rold: number;
  /** meia distância entre as bochechas */
  meio_rold: number;
  /** bochechas da roldana (lado do eixo, lado interno) */
  boch_ext: number;
  boch_int: number;
  y_eixo: number;
  /** faces internas das paredes da travessa */
  Y0: number;
  Y1: number;
  /** plano da roldana de saída, ao lado do perfil U */
  y_saida: number;
  /** altura em que o cordão interno chega ao tambor */
  z_janela: number;
  /** meia largura do espalhador dos cordões */
  espalha: number;

  lastro_kg_m: number;
  lastro_esp: number;
}

export function calcularTravessa(c: Config, g: GBase & GGuia): GTravessa {
  const tr = c.travessa;
  const tr_alt = tr.altura;
  const tr_parede = tr.parede;
  const tr_bloco = 12.0;
  const tr_piso = 4.0;
  const tr_folga_ponta = 0.5;
  const tr_lingua = 10.0;
  const lingua_larg = g.canal_larg - 0.6;
  const z_lingua = tr_alt - 12.0;
  if (tr_lingua - tr_folga_ponta > g.canal - 3) {
    throw new ErroDeCalculo(
      "perfil_raso_para_lingua",
      "guia.perfil_altura pequena para a língua da travessa.",
    );
  }
  // Quanto cada borda sobe ou desce ao fechar.
  const curso = g.r_cord * Math.sin(g.fech);
  const tamb_nucleo = Math.max(28.0, Math.ceil((2 * curso) / radianos(170)));
  const tamb_flange = tamb_nucleo + 6;
  const z_eixo = Math.max(tr_parede, tr_piso) + tamb_flange / 2 + 1;
  if (tr_alt < z_eixo + tamb_flange / 2 + 1) {
    throw new ErroDeCalculo(
      "travessa_baixa_para_tambor",
      `travessa.altura deve ser pelo menos ${Math.ceil(z_eixo + tamb_flange / 2 + 1)} para caber o tambor.`,
      { altura_minima: Math.ceil(z_eixo + tamb_flange / 2 + 1) },
    );
  }
  const rold_larg = 8.4;
  const rold_flange = 14.0;
  const rold_sulco = 9.0;
  const r_rold = rold_sulco / 2 + g.cord_elev / 2;
  const z_rold = Math.max(tr_parede, tr_piso) + 0.8 + rold_flange / 2;
  const meio_rold = rold_larg / 2 + 0.2;
  const boch_ext = 3.6;
  const boch_int = 2.4;
  const y_eixo = g.y_cord - meio_rold - boch_ext - 0.8 - tamb_flange / 2;
  const Y0 = y_eixo - tamb_flange / 2 - 1;
  const y_saida = g.u_larg / 2 + 0.7 + meio_rold;
  const Y1 = Math.max(y_saida + meio_rold, g.y_cord + meio_rold + boch_int + 0.5);
  const z_janela = z_eixo + tamb_nucleo / 2;
  if (z_janela - 5 < z_rold + r_rold + 4 * g.cord_elev) {
    throw new ErroDeCalculo(
      "cordoes_se_cruzam",
      "travessa.altura pequena: os cordões de elevação cruzariam o cordão de inclinação.",
    );
  }
  const espalha = g.r_cord + 6;
  if (g.r_cord - g.cord_esp / 2 - 2 < Math.max(-(Y0 - tr_parede), Y1 + tr_parede)) {
    throw new ErroDeCalculo(
      "lamina_estreita_para_travessa",
      "Lâmina estreita demais: os cordões de espaçamento cairiam dentro da travessa.",
    );
  }

  return {
    tr_alt, tr_parede,
    folga_topo: tr.folga_topo,
    eixo: tr.eixo_diametro,
    tr_bloco, tr_piso, tr_folga_ponta, tr_lingua, lingua_larg, z_lingua,
    tamb_nucleo, tamb_flange, z_eixo,
    rold_larg, rold_flange, rold_sulco, r_rold, z_rold, meio_rold, boch_ext, boch_int,
    y_eixo, Y0, Y1, y_saida, z_janela, espalha,
    lastro_kg_m: c.barra_inferior.lastro_kg_m,
    lastro_esp: c.barra_inferior.lastro_espessura,
  };
}
