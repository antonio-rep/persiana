import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { cilindro, construir, cortar, prisma } from "./primitivas";
import type { Ponto2 } from "./primitivas";

/** Perfil do cunho visto de frente (X, Y), mm: base, pescoço e os dois chifres. */
export const PERFIL_DO_CUNHO: readonly Ponto2[] = [
  [-30, 0],
  [30, 0],
  [30, 4],
  [8, 4],
  [8, 14],
  [32, 14],
  [32, 20],
  [-32, 20],
  [-32, 14],
  [-8, 14],
  [-8, 4],
  [-30, 4],
];

/** Largura do cunho (extrusão em Z), mm. */
export const LARGURA_DO_CUNHO = 14;

/**
 * Cunho de parede para amarrar os cordões (`cunho()` do gerar.py). Não
 * depende da configuração. Dois furos de 4,5 mm na base, para os parafusos.
 *
 * O chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function cunho(m: ManifoldToplevel): Manifold {
  return construir((e) => {
    const corpo = prisma(m, e, PERFIL_DO_CUNHO, 0, LARGURA_DO_CUNHO);
    const furos = [-22, 22].map((x) =>
      cilindro(m, e, 4.5, [x, -1, LARGURA_DO_CUNHO / 2], [x, 5, LARGURA_DO_CUNHO / 2]),
    );
    return cortar(e, corpo, furos);
  });
}
