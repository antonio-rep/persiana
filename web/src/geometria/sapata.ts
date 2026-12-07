import type { Manifold, ManifoldToplevel } from "manifold-3d";
import type { Geometria } from "../nucleo/calcular";
import { cilindro, construir, cortar } from "./primitivas";

/** Campos de `g` que a sapata usa, com os nomes do gerar.py. */
export type CamposDaSapata = Pick<Geometria, "sapata_esp" | "d_pressao">;

export function camposDaSapata(g: CamposDaSapata): CamposDaSapata {
  return { sapata_esp: g.sapata_esp, d_pressao: g.d_pressao };
}

/** Diâmetro do disco, mm. */
export const DIAMETRO_DA_SAPATA = 25;
/** Profundidade do rebaixo que recebe a ponta do parafuso de pressão, mm. */
export const REBAIXO_DA_SAPATA = 1.5;

function conferir(g: CamposDaSapata): void {
  for (const [nome, valor] of Object.entries(camposDaSapata(g))) {
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
      throw new Error(`sapata: ${nome} deve ser um número positivo`);
    }
  }
  if (g.sapata_esp <= REBAIXO_DA_SAPATA) {
    throw new Error(`sapata: sapata_esp deve ser maior que ${REBAIXO_DA_SAPATA}`);
  }
  if (g.d_pressao + 0.6 >= DIAMETRO_DA_SAPATA - 2) {
    throw new Error("sapata: d_pressao grande demais para o disco de 25 mm");
  }
}

/**
 * Sapata entre o parafuso de pressão e a parede: disco com rebaixo para a
 * ponta do parafuso (`sapata(g)` do gerar.py). Face lisa na mesa.
 *
 * O chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function sapata(m: ManifoldToplevel, g: CamposDaSapata): Manifold {
  conferir(g);
  const esp = g.sapata_esp;
  return construir((e) => {
    const disco = cilindro(m, e, DIAMETRO_DA_SAPATA, [0, 0, 0], [0, 0, esp]);
    const rebaixo = cilindro(
      m,
      e,
      g.d_pressao + 0.6,
      [0, 0, esp - REBAIXO_DA_SAPATA],
      [0, 0, esp + 1],
    );
    return cortar(e, disco, rebaixo);
  });
}
