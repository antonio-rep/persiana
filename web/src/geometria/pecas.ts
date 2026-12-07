import type { Manifold, ManifoldToplevel } from "manifold-3d";
import type { Geometria } from "../nucleo/calcular";
import { extrairMalha } from "./malha";
import type { MalhaIndexada } from "./malha";
import { medidasDaPonteira, ponteira } from "./ponteira";
import type { NomePeca } from "./protocolo";

export interface PecaGerada extends MalhaIndexada {
  /** mm³ */
  volume: number;
}

/**
 * Sólido de uma peça na posição de impressão (centrado em XY, apoiado em
 * Z = 0, como o `gravar_stl` do gerar.py). Quem chama libera com `delete()`.
 */
export function solidoDaPeca(m: ManifoldToplevel, peca: NomePeca, g: Geometria): Manifold {
  switch (peca) {
    case "ponteira":
      return ponteira(m, medidasDaPonteira(g));
  }
}

/**
 * Gera uma peça a partir da geometria calculada e devolve a malha já fora do
 * WASM; o sólido é liberado aqui.
 */
export function gerarPeca(m: ManifoldToplevel, peca: NomePeca, g: Geometria): PecaGerada {
  const solido = solidoDaPeca(m, peca, g);
  try {
    return { ...extrairMalha(solido), volume: solido.volume() };
  } finally {
    solido.delete();
  }
}
