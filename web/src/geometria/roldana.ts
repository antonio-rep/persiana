import type { Manifold, ManifoldToplevel } from "manifold-3d";
import type { Geometria } from "../nucleo/calcular";
import { cilindro, construir, cortar, torneado } from "./primitivas";

/** Campos de `g` que a roldana usa, com os nomes do gerar.py. */
export type CamposDaRoldana = Pick<Geometria, "rold_flange" | "rold_sulco" | "rold_larg">;

export function camposDaRoldana(g: CamposDaRoldana): CamposDaRoldana {
  return { rold_flange: g.rold_flange, rold_sulco: g.rold_sulco, rold_larg: g.rold_larg };
}

/** Furo do parafuso que serve de eixo, mm. */
export const FURO_DA_ROLDANA = 3.4;

function conferir(g: CamposDaRoldana): void {
  for (const [nome, valor] of Object.entries(camposDaRoldana(g))) {
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
      throw new Error(`roldana: ${nome} deve ser um número positivo`);
    }
  }
  if (g.rold_sulco >= g.rold_flange) {
    throw new Error("roldana: rold_sulco deve ser menor que a flange");
  }
  if (g.rold_sulco <= FURO_DA_ROLDANA + 2) {
    throw new Error("roldana: rold_sulco pequeno demais para o furo do eixo");
  }
  const rampa = (g.rold_flange - g.rold_sulco) / 2;
  if (g.rold_larg <= 2 * (0.6 + rampa)) {
    throw new Error("roldana: rold_larg pequena demais para o sulco em V");
  }
}

/**
 * Roldana do cordão de elevação, com sulco em V (`roldana(g)` do gerar.py).
 * Sai com o eixo em Z; a lista de peças manda imprimir deitada.
 *
 * O chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function roldana(m: ManifoldToplevel, g: CamposDaRoldana): Manifold {
  conferir(g);
  const f = g.rold_flange;
  const s = g.rold_sulco;
  const w = g.rold_larg;
  const rampa = (f - s) / 2;
  return construir((e) => {
    const corpo = torneado(m, e, [
      [f, 0],
      [f, 0.6],
      [s, 0.6 + rampa],
      [s, w - 0.6 - rampa],
      [f, w - 0.6],
      [f, w],
    ]);
    return cortar(e, corpo, cilindro(m, e, FURO_DA_ROLDANA, [0, 0, -1], [0, 0, w + 1]));
  });
}
