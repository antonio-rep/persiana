import type { ManifoldToplevel } from "manifold-3d";
import { extrairMalha } from "./malha";
import type { MalhaIndexada } from "./malha";
import { PONTEIRA_JANELA_233X144, ponteira } from "./ponteira";
import type { NomePeca } from "./protocolo";

export interface PecaGerada extends MalhaIndexada {
  /** mm³ */
  volume: number;
}

/**
 * Gera uma peça e devolve a malha já fora do WASM; o sólido é liberado aqui.
 * Na fase 0 as medidas são fixas (janela 233x144); na fase 1 vêm de `calcular()`.
 */
export function gerarPeca(m: ManifoldToplevel, peca: NomePeca): PecaGerada {
  switch (peca) {
    case "ponteira": {
      const solido = ponteira(m, PONTEIRA_JANELA_233X144);
      try {
        return { ...extrairMalha(solido), volume: solido.volume() };
      } finally {
        solido.delete();
      }
    }
  }
}
