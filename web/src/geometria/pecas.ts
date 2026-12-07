import type { ManifoldToplevel } from "manifold-3d";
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
 * Gera uma peça a partir da geometria calculada e devolve a malha já fora do
 * WASM; o sólido é liberado aqui.
 */
export function gerarPeca(m: ManifoldToplevel, peca: NomePeca, g: Geometria): PecaGerada {
  switch (peca) {
    case "ponteira": {
      const solido = ponteira(m, medidasDaPonteira(g));
      try {
        return { ...extrairMalha(solido), volume: solido.volume() };
      } finally {
        solido.delete();
      }
    }
  }
}
