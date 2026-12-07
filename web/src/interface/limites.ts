/**
 * Limites do projeto que valem para qualquer configuração: vento, ancoragem
 * dos cabos e peso para recolher. O texto é o da seção "Limites deste projeto"
 * do LEIA-ME.md, com os números da geometria calculada. Sem DOM. Ver D59.
 */
import type { Geometria } from "../nucleo/calcular";
import { RENDIMENTO_ROLDANA } from "../nucleo/calculo/estimativas";
import { contar, numero, numeroCurto } from "./numeros";

export interface LimiteDoProjeto {
  /** Estável; os testes e a página identificam o item por ele. */
  readonly id: "vento" | "ancoragem" | "peso" | "estimativa";
  readonly titulo: string;
  readonly texto: string;
}

/** Acima disto o `calcular()` pede o moitão 2:1 (aviso `puxada_pesada`), kgf. */
export const PUXADA_QUE_PEDE_MOITAO = 6;

export type CamposDosLimites = Pick<
  Geometria,
  "ncabos" | "tensao" | "pressao_vento" | "flecha_cabo" | "flecha_vento" | "massa_cortina" | "forca_puxar"
>;

export function limitesDoProjeto(g: CamposDosLimites): LimiteDoProjeto[] {
  const vento = `vento de ${numeroCurto(g.pressao_vento)} Pa`;
  const recolher =
    "Com vento forte previsto, recolha a persiana: lâmina baixada e fechada em temporal " +
    "pode rasgar os rasgos do forro.";
  const limites: LimiteDoProjeto[] = [];

  if (g.ncabos > 0) {
    limites.push({
      id: "vento",
      titulo: "Vento",
      texto:
        `O cabo guia segura a lâmina, mas cede cerca de ${numero(g.flecha_cabo, 0)} mm no meio ` +
        `da altura com ${vento} e lâminas fechadas. ${recolher}`,
    });
    limites.push({
      id: "ancoragem",
      titulo: "Ancoragem dos cabos",
      texto:
        `Cada cabo puxa a verga para baixo e o peitoril para cima com ${numeroCurto(g.tensao)} N, ` +
        `o tempo todo (${numeroCurto(g.ncabos * g.tensao)} N em ` +
        `${contar(g.ncabos, "cabo", "cabos")}). Use chumbador metálico com olhal em concreto ou ` +
        "alvenaria maciça. Bucha de plástico, reboco, bloco vazado e o perfil da esquadria não servem.",
    });
  } else {
    limites.push({
      id: "vento",
      titulo: "Vento",
      texto:
        "Sem cabo guia, só os pinos das pontas seguram a lâmina: flecha estimada de " +
        `${numero(g.flecha_vento, 1)} mm com ${vento} e lâminas fechadas. ${recolher}`,
    });
  }

  const moitao =
    g.forca_puxar > PUXADA_QUE_PEDE_MOITAO
      ? " Monte o moitão 2:1 nos cordões de elevação: a puxada cai para cerca de " +
        `${numero(g.forca_puxar / 2 / RENDIMENTO_ROLDANA, 0)} kgf.`
      : "";
  limites.push({
    id: "peso",
    titulo: "Peso para recolher",
    texto:
      `A cortina inteira, ${numero(g.massa_cortina, 1)} kg, sobe de uma vez: puxada de cerca de ` +
      `${numero(g.forca_puxar, 0)} kgf.${moitao}`,
  });

  limites.push({
    id: "estimativa",
    titulo: "Não validado em bancada",
    texto:
      "Flechas, cabo e puxada são estimativas para comparar opções, não garantia. Percurso dos " +
      "cordões, atrito das roldanas e folga dos rasgos dependem de teste físico.",
  });
  return limites;
}
