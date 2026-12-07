import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { medidasDoCalco } from "./gabaritos";
import type { CamposDoCalco } from "./gabaritos";
import { caixa, construir, cortar } from "./primitivas";

/**
 * Calço da folga de dilatação (D55): garfo com a espessura de `folga_p`, que
 * entra entre a face da ponteira e a boca do perfil U com o pino na fenda. Os
 * dois dentes apoiam nas pontas das abas do perfil; aperta-se o parafuso de
 * pressão até o calço ficar justo.
 *
 * Como sai daqui, já deitado para imprimir: X ao longo do calço, com a ponta
 * dos dentes em X = 0 e o cabo para X positivo; Y através, simétrico, com a
 * fenda no meio; Z de 0 à espessura.
 *
 * Lança se a configuração não permite a peça (ver `medidasDoCalco`). O
 * chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function calcoDeDilatacao(m: ManifoldToplevel, campos: CamposDoCalco): Manifold {
  const resultado = medidasDoCalco(campos);
  if (!resultado.ok) throw new Error(`calço de dilatação: ${resultado.motivo}`);
  const { comprimento, largura, espessura, fenda, profundidade } = resultado.medidas;
  return construir((e) => {
    const placa = caixa(m, e, 0, comprimento, -largura / 2, largura / 2, 0, espessura);
    // Sobra de 1 mm para o corte não terminar em face coincidente.
    return cortar(e, placa, caixa(m, e, -1, profundidade, -fenda / 2, fenda / 2, -1, espessura + 1));
  });
}
