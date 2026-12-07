import type { Manifold, ManifoldToplevel } from "manifold-3d";
import {
  BATENTE_DO_GABARITO,
  COMPRIMENTO_DA_FENDA,
  LARGURA_DA_FENDA,
  PLACA_DO_GABARITO,
  medidasDoGabaritoDeCorte,
} from "./gabaritos";
import type { CamposDoGabaritoDeCorte } from "./gabaritos";
import { caixa, construir, cortar, unir } from "./primitivas";

/**
 * Gabarito de corte do forro (D50): placa que apoia sobre a face da régua de
 * forro e corre ao longo dela, com um batente que encosta na borda e duas
 * fendas para o estilete, uma a `apara` e outra a `c` (largura da tira) da
 * face do batente.
 *
 * Como sai daqui, já na orientação de impressão: X ao longo da régua, de 0 ao
 * comprimento; Y = 0 é a face do batente que encosta no forro, a placa vai até
 * `fimDaPlaca` e o batente fica em Y negativo; a placa está de Z = 0 a 6 (na
 * mesa) e o batente sobe dela. No uso, a peça vai virada, com a placa em cima.
 *
 * Lança se a configuração não permite o gabarito (ver
 * `medidasDoGabaritoDeCorte`). O chamador é dono do sólido devolvido e deve
 * chamar `delete()`.
 */
export function gabaritoDeCorte(m: ManifoldToplevel, campos: CamposDoGabaritoDeCorte): Manifold {
  const resultado = medidasDoGabaritoDeCorte(campos);
  if (!resultado.ok) throw new Error(`gabarito de corte: ${resultado.motivo}`);
  const { comprimento, alturaDoBatente, fendas, fimDaPlaca } = resultado.medidas;
  const z1 = PLACA_DO_GABARITO;
  // Fenda no meio do comprimento, fechada nas pontas: a placa continua inteira.
  const x0 = (comprimento - COMPRIMENTO_DA_FENDA) / 2;
  const x1 = x0 + COMPRIMENTO_DA_FENDA;
  const meia = LARGURA_DA_FENDA / 2;
  return construir((e) => {
    const placa = caixa(m, e, 0, comprimento, -BATENTE_DO_GABARITO, fimDaPlaca, 0, z1);
    const batente = caixa(m, e, 0, comprimento, -BATENTE_DO_GABARITO, 0, z1, z1 + alturaDoBatente);
    const cortes = [fendas.apara, fendas.largura].map((y) =>
      caixa(m, e, x0, x1, y - meia, y + meia, -1, z1 + 1),
    );
    return cortar(e, unir(e, placa, batente), cortes);
  });
}
