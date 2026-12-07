import type { Manifold, ManifoldToplevel } from "manifold-3d";
import {
  ESPESSURA_DO_PENTE,
  LOMBADA_DO_PENTE,
  medidasDoGabaritoDePasso,
} from "./gabaritos";
import type { CamposDoGabaritoDePasso } from "./gabaritos";
import { caixa, construir, unir } from "./primitivas";

/**
 * Gabarito de passo dos cordões de espaçamento (D51): pente que encaixa a
 * borda do anel do passador de lâminas vizinhas, uma em cada assento, a
 * `passo` uma da outra, enquanto o cordão é colado nas fendas.
 *
 * Como sai daqui, já deitado para imprimir: X ao longo da pilha de lâminas,
 * de 0 ao comprimento; a lombada fica em Y negativo e os dentes saem de Y = 0
 * (o fundo dos assentos, onde a borda do anel encosta); Z de 0 a 5.
 *
 * Lança se a configuração não permite o gabarito (ver
 * `medidasDoGabaritoDePasso`). O chamador é dono do sólido devolvido e deve
 * chamar `delete()`.
 */
export function gabaritoDePasso(m: ManifoldToplevel, campos: CamposDoGabaritoDePasso): Manifold {
  const resultado = medidasDoGabaritoDePasso(campos);
  if (!resultado.ok) throw new Error(`gabarito de passo: ${resultado.motivo}`);
  const { comprimento, assento, profundidade, inicios } = resultado.medidas;
  const z1 = ESPESSURA_DO_PENTE;
  return construir((e) => {
    const lombada = caixa(m, e, 0, comprimento, -LOMBADA_DO_PENTE, 0, 0, z1);
    // Dentes: da ponta até o primeiro assento, entre assentos, e do último até a ponta.
    const dentes: Manifold[] = [];
    let x = 0;
    for (const inicio of inicios) {
      dentes.push(caixa(m, e, x, inicio, 0, profundidade, 0, z1));
      x = inicio + assento;
    }
    dentes.push(caixa(m, e, x, comprimento, 0, profundidade, 0, z1));
    return unir(e, lombada, dentes);
  });
}
