import type { Manifold, ManifoldToplevel } from "manifold-3d";
import type { Geometria } from "../nucleo/calcular";
import { cunho } from "./cunho";
import { malhaParaImprimir } from "./malha";
import type { MalhaIndexada } from "./malha";
import { camposDoPassador, passador } from "./passador";
import { medidasDaPonteira, ponteira } from "./ponteira";
import type { NomePeca } from "./protocolo";
import { camposDaRoldana, roldana } from "./roldana";
import { camposDaSapata, sapata } from "./sapata";
import { camposDoSuporte, suporteGuia, testeDoSuporte } from "./suporte-guia";
import { camposDoTambor, tambor } from "./tambor";

export interface PecaGerada extends MalhaIndexada {
  /** mm³ */
  volume: number;
}

/** Sólido de uma peça como a função dela o constrói; quem chama libera. */
function construirPeca(m: ManifoldToplevel, peca: NomePeca, g: Geometria): Manifold {
  switch (peca) {
    case "ponteira":
      return ponteira(m, medidasDaPonteira(g));
    case "passador":
      return passador(m, camposDoPassador(g));
    case "tambor":
      return tambor(m, camposDoTambor(g));
    case "roldana":
      return roldana(m, camposDaRoldana(g));
    case "sapata":
      return sapata(m, camposDaSapata(g));
    case "cunho":
      return cunho(m);
    case "suporte_guia":
      return suporteGuia(m, camposDoSuporte(g));
    case "teste_suporte":
      return testeDoSuporte(m, camposDoSuporte(g));
  }
}

/**
 * Desloca o sólido para a posição de impressão: centrado em XY e apoiado em
 * Z = 0, como o `gravar_stl` do gerar.py.
 *
 * Fica dono do sólido recebido: devolve o próprio (se já estava no lugar) ou
 * um novo, liberando o recebido. Quem chama libera o devolvido.
 */
export function emPosicaoDeImpressao(solido: Manifold): Manifold {
  let desloc: [number, number, number];
  try {
    const { min, max } = solido.boundingBox();
    desloc = [-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2, -min[2]];
    if (!desloc.every(Number.isFinite)) {
      throw new Error("peça vazia: sem caixa envolvente");
    }
  } catch (erro) {
    solido.delete();
    throw erro;
  }
  if (desloc.every((d) => d === 0)) return solido;
  try {
    return solido.translate(desloc);
  } finally {
    solido.delete();
  }
}

/**
 * Sólido de uma peça na posição de impressão (centrado em XY, apoiado em
 * Z = 0). Quem chama libera com `delete()`.
 */
export function solidoDaPeca(m: ManifoldToplevel, peca: NomePeca, g: Geometria): Manifold {
  return emPosicaoDeImpressao(construirPeca(m, peca, g));
}

/**
 * Gera uma peça a partir da geometria calculada e devolve a malha já fora do
 * WASM, limpa e conferida (fechada); o sólido é liberado aqui.
 */
export function gerarPeca(m: ManifoldToplevel, peca: NomePeca, g: Geometria): PecaGerada {
  const solido = solidoDaPeca(m, peca, g);
  try {
    return { ...malhaParaImprimir(solido), volume: solido.volume() };
  } finally {
    solido.delete();
  }
}
