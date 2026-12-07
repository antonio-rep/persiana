import type { GBase } from "./base";
import { ErroDeCalculo } from "./erros";
import type { GLargura } from "./largura";
import type { GTravessa } from "./travessa";

/**
 * Parte 3c do `calcular()` do gerar.py (linhas 347 a 363): travessa em
 * segmentos que cabem na mesa, com as emendas longe das estações.
 */
export interface GSegmentos {
  /** luva que cobre cada emenda */
  luva_comp: number;
  /** número de segmentos da travessa */
  nt: number;
  /** comprimento de cada segmento */
  Ltseg: number;
}

/** Quantas divisões a mais o gerar.py tenta além da mínima. */
const TENTATIVAS = 10;

export function calcularSegmentos(g: GBase & GTravessa & GLargura): GSegmentos {
  const luva_comp = 40.0;
  const margem = luva_comp / 2 + 2;
  const minimo = Math.ceil(g.Lt / (g.lmax - g.tr_lingua));
  let nt: number | undefined;
  for (let tentativa = minimo; tentativa < minimo + TENTATIVAS; tentativa++) {
    const seg = g.Lt / tentativa;
    if (seg < 90) break;
    let livre = true;
    for (let j = 1; j < tentativa && livre; j++) {
      for (const [x] of g.est_local) {
        if (x - g.pe - margem < j * seg && j * seg < x + g.pd + margem) {
          livre = false;
          break;
        }
      }
    }
    if (livre) {
      nt = tentativa;
      break;
    }
  }
  if (nt === undefined) {
    throw new ErroDeCalculo(
      "travessa_sem_divisao",
      "Não achei divisão da travessa com emendas longe das estações; " +
        "mude impressora.comprimento_max_peca ou vao.cabos.",
    );
  }
  return { luva_comp, nt, Ltseg: g.Lt / nt };
}
