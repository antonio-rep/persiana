import type { Manifold, ManifoldToplevel } from "manifold-3d";
import {
  ABA_DA_POSICAO,
  APOIO_DO_BATENTE,
  BASE_DA_POSICAO,
  FURO_DA_ABA,
  MARCA_DO_BERCO,
  OBLONGO_DA_ABA,
  PAREDE_DA_POSICAO,
  PAREDE_DO_BATENTE,
  medidasDoBatente,
  medidasDoBerco,
} from "./gabaritos";
import type { CamposDoBatente, CamposDoBerco } from "./gabaritos";
import { caixa, construir, cortar, oblongo, unir } from "./primitivas";
import type { Escopo } from "./primitivas";

/** Furos oblongos das duas abas, ao longo da tira, atravessando a base. */
function furosDasAbas(m: ManifoldToplevel, e: Escopo, x: number, furo: number): Manifold[] {
  return [furo, -furo].map((y) =>
    oblongo(m, e, FURO_DA_ABA, OBLONGO_DA_ABA, x, y, -1, BASE_DA_POSICAO + 1, "x"),
  );
}

/**
 * Batente de ponta da tira (D52): parede onde a ponta encosta, apoio que deixa
 * a tira na altura em que ela fica dentro do passador e duas guias laterais.
 * Parafusado numa tábua pelas abas. Um em cada ponta: o da esquerda é a origem
 * das posições dos berços; o outro, a `Lf` dele, confere o corte.
 *
 * Como sai daqui, já na posição de impressão e de uso: X ao longo da tira, com
 * a face do batente em X = 0 e a tira para X positivo; Y através da tira,
 * simétrico; Z = 0 no tampo da tábua.
 *
 * Lança se a configuração não permite a peça (ver `medidasDoBatente`). O
 * chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function batenteDePonta(m: ManifoldToplevel, campos: CamposDoBatente): Manifold {
  const resultado = medidasDoBatente(campos);
  if (!resultado.ok) throw new Error(`batente de ponta: ${resultado.motivo}`);
  const { largura, altura, canal, apoio, furo } = resultado.medidas;
  const x0 = -PAREDE_DO_BATENTE;
  const x1 = APOIO_DO_BATENTE;
  const meio = canal / 2;
  const fora = meio + PAREDE_DA_POSICAO;
  return construir((e) => {
    const base = caixa(m, e, x0, x1, -largura / 2, largura / 2, 0, BASE_DA_POSICAO);
    const corpo = unir(e, base, [
      caixa(m, e, x0, 0, -fora, fora, BASE_DA_POSICAO, altura),
      caixa(m, e, 0, x1, -meio, meio, BASE_DA_POSICAO, apoio),
      caixa(m, e, 0, x1, meio, fora, BASE_DA_POSICAO, altura),
      caixa(m, e, 0, x1, -fora, -meio, BASE_DA_POSICAO, altura),
    ]);
    return cortar(e, corpo, furosDasAbas(m, e, (x0 + x1) / 2, furo));
  });
}

/**
 * Berço do passador (D52): dois bolsos de três paredes, um para cada orelha do
 * passador, aberto em cima para a tira sair com o passador colado. As paredes
 * ao longo de Y travam a posição ao longo da tira; a de fora centra na largura.
 * A fenda no topo da parede de fora marca o meio do anel, onde fica a fenda dos
 * cordões: é dela que se mede até a face do batente.
 *
 * Como sai daqui, já na posição de impressão e de uso: X ao longo da tira, com
 * o meio do anel em X = 0; Y através da tira, simétrico; Z = 0 no tampo da
 * tábua, passador assentado em Z = 3.
 *
 * Lança se a configuração não permite a peça (ver `medidasDoBerco`). O
 * chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function bercoDoPassador(m: ManifoldToplevel, campos: CamposDoBerco): Manifold {
  const resultado = medidasDoBerco(campos);
  if (!resultado.ok) throw new Error(`berço do passador: ${resultado.motivo}`);
  const { comprimento, largura, altura, bolso, raiz, fundo, furo } = resultado.medidas;
  const parede = bolso / 2 + PAREDE_DA_POSICAO;
  const fora = fundo + PAREDE_DA_POSICAO;
  // Sobra para o corte não terminar em face coincidente.
  const SOBRA = 1;
  return construir((e) => {
    const base = caixa(m, e, -comprimento / 2, comprimento / 2, -largura / 2, largura / 2, 0, BASE_DA_POSICAO);
    const blocos: Manifold[] = [];
    const cortes: Manifold[] = furosDasAbas(m, e, 0, furo);
    for (const lado of [1, -1] as const) {
      const y = (a: number, b: number): [number, number] =>
        lado > 0 ? [a, b] : [-b, -a];
      blocos.push(caixa(m, e, -parede, parede, ...y(raiz, fora), BASE_DA_POSICAO, altura));
      cortes.push(
        caixa(m, e, -bolso / 2, bolso / 2, ...y(raiz - SOBRA, fundo), BASE_DA_POSICAO, altura + SOBRA),
        caixa(
          m,
          e,
          -MARCA_DO_BERCO / 2,
          MARCA_DO_BERCO / 2,
          ...y(fundo - SOBRA, fora + SOBRA),
          (BASE_DA_POSICAO + altura) / 2,
          altura + SOBRA,
        ),
      );
    }
    return cortar(e, unir(e, base, blocos), cortes);
  });
}
