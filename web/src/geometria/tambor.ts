import type { Manifold, ManifoldToplevel } from "manifold-3d";
import type { Geometria } from "../nucleo/calcular";
import { cilindro, construir, cortar, tronco, unir } from "./primitivas";

/** Campos de `g` que o tambor usa, com os nomes do gerar.py. */
export type CamposDoTambor = Pick<Geometria, "tamb_nucleo" | "tamb_flange" | "eixo" | "cord_esp">;

export function camposDoTambor(g: CamposDoTambor): CamposDoTambor {
  return {
    tamb_nucleo: g.tamb_nucleo,
    tamb_flange: g.tamb_flange,
    eixo: g.eixo,
    cord_esp: g.cord_esp,
  };
}

/** Diâmetro do cubo que recebe o parafuso de trava, mm. */
export const CUBO_DO_TAMBOR = 16;
/** Altura total do tambor, mm. */
export const ALTURA_DO_TAMBOR = 18;

function conferir(g: CamposDoTambor): void {
  for (const [nome, valor] of Object.entries(camposDoTambor(g))) {
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
      throw new Error(`tambor: ${nome} deve ser um número positivo`);
    }
  }
  if (g.tamb_flange < g.tamb_nucleo) {
    throw new Error("tambor: tamb_flange deve ser pelo menos o núcleo");
  }
  if (g.tamb_nucleo < CUBO_DO_TAMBOR) {
    throw new Error(`tambor: tamb_nucleo deve ser pelo menos ${CUBO_DO_TAMBOR}`);
  }
  const furoDoEixo = g.eixo + 0.3;
  if (furoDoEixo > CUBO_DO_TAMBOR - 2) {
    throw new Error("tambor: eixo grosso demais para o cubo de 16 mm");
  }
  // A passagem do cordão fica entre o furo do eixo e a superfície do núcleo.
  const x = (g.eixo / 2 + g.tamb_nucleo / 2) / 2;
  const raio = (g.cord_esp + 0.8) / 2;
  if (x - raio <= furoDoEixo / 2 || x + raio >= g.tamb_nucleo / 2) {
    throw new Error("tambor: a passagem do cordão não cabe entre o eixo e o núcleo");
  }
}

/**
 * Tambor dos cordões: gira com o eixo (`tambor(g)` do gerar.py). Impresso com
 * o eixo na vertical, flange de baixo na mesa.
 *
 * O chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function tambor(m: ManifoldToplevel, g: CamposDoTambor): Manifold {
  conferir(g);
  const n = g.tamb_nucleo;
  const f = g.tamb_flange;
  return construir((e) => {
    const base = cilindro(m, e, f, [0, 0, 0], [0, 0, 1.5]);
    const corpo = unir(e, base, [
      cilindro(m, e, n, [0, 0, 1.4], [0, 0, 5.6]),
      tronco(m, e, n, f, [0, 0, 5.5], [0, 0, 8.5]),
      cilindro(m, e, f, [0, 0, 8.4], [0, 0, 10]),
      cilindro(m, e, CUBO_DO_TAMBOR, [0, 0, 9.9], [0, 0, ALTURA_DO_TAMBOR]),
    ]);
    const x = -(g.eixo / 2 + n / 2) / 2; // entre o furo do eixo e a superfície
    return cortar(e, corpo, [
      cilindro(m, e, g.eixo + 0.3, [0, 0, -1], [0, 0, ALTURA_DO_TAMBOR + 1]),
      cilindro(m, e, g.cord_esp + 0.8, [x, -f, 3.5], [x, f, 3.5]), // passagem do cordão
      cilindro(m, e, 3.4, [0, 0, 14], [10, 0, 14]), // parafuso de trava
    ]);
  });
}
