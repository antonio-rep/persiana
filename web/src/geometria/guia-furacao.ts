import type { Manifold, ManifoldToplevel } from "manifold-3d";
import {
  FURO_GUIA,
  MARCA_DA_GUIA,
  PLACA_DA_GUIA,
  TAMPA_DA_GUIA,
  medidasDaGuiaDasAbas,
  medidasDaGuiaDoFundo,
} from "./gabaritos";
import type { CamposDaGuiaDasAbas, CamposDaGuiaDoFundo } from "./gabaritos";
import { caixa, cilindro, construir, cortar } from "./primitivas";

/** Sobra dos cortes, para não terminarem em face coincidente. */
const SOBRA = 1;

/**
 * Guia do furo do fundo do perfil U (D53): sela que abraça o perfil pelas
 * costas, com furo-guia para broca piloto no centro da largura. As fendas nas
 * duas faces de fora ficam na linha do furo, para alinhar com o risco feito no
 * perfil.
 *
 * Como sai daqui, na posição de impressão (no uso fica de cabeça para baixo,
 * sobre as costas do perfil): X ao longo do perfil, de 0 a 40, furo em X = 20;
 * Y através, simétrico; placa de Z = 0 a 8, paredes para cima.
 *
 * Lança se a configuração não permite a peça (ver `medidasDaGuiaDoFundo`). O
 * chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function guiaDoFuroDoFundo(m: ManifoldToplevel, campos: CamposDaGuiaDoFundo): Manifold {
  const resultado = medidasDaGuiaDoFundo(campos);
  if (!resultado.ok) throw new Error(`guia do furo do fundo: ${resultado.motivo}`);
  const { comprimento, largura, altura, canal } = resultado.medidas;
  const meio = comprimento / 2;
  return construir((e) => {
    const bloco = caixa(m, e, 0, comprimento, -largura / 2, largura / 2, 0, altura);
    const cortes: Manifold[] = [
      caixa(m, e, -SOBRA, comprimento + SOBRA, -canal / 2, canal / 2, PLACA_DA_GUIA, altura + SOBRA),
      cilindro(m, e, FURO_GUIA, [meio, 0, -SOBRA], [meio, 0, PLACA_DA_GUIA + SOBRA]),
    ];
    for (const lado of [1, -1]) {
      const fora = (lado * largura) / 2;
      const dentro = fora - lado * MARCA_DA_GUIA;
      cortes.push(
        caixa(
          m,
          e,
          meio - MARCA_DA_GUIA / 2,
          meio + MARCA_DA_GUIA / 2,
          Math.min(dentro, fora + lado * SOBRA),
          Math.max(dentro, fora + lado * SOBRA),
          -SOBRA,
          altura + SOBRA,
        ),
      );
    }
    return cortar(e, bloco, cortes);
  });
}

/**
 * Guia do furo das abas do perfil U (D53): sela com tampa que encosta na ponta
 * de cima do perfil e furo-guia atravessando as duas paredes, onde passa o
 * parafuso da língua da travessa.
 *
 * Como sai daqui, na posição de impressão (no uso fica de cabeça para baixo,
 * sobre as costas do perfil): X ao longo do perfil, com a face de dentro da
 * tampa em X = 0 e o perfil para X positivo; Y através, simétrico; placa de
 * Z = 0 a 8, costas do perfil em Z = 8, borda das abas em Z = 8 + u_alt.
 *
 * Lança se a configuração não permite a peça (ver `medidasDaGuiaDasAbas`). O
 * chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function guiaDoFuroDasAbas(m: ManifoldToplevel, campos: CamposDaGuiaDasAbas): Manifold {
  const resultado = medidasDaGuiaDasAbas(campos);
  if (!resultado.ok) throw new Error(`guia do furo das abas: ${resultado.motivo}`);
  const { comprimento, largura, altura, canal, daPonta, zDoFuro } = resultado.medidas;
  const x1 = comprimento - TAMPA_DA_GUIA;
  return construir((e) => {
    const bloco = caixa(m, e, -TAMPA_DA_GUIA, x1, -largura / 2, largura / 2, 0, altura);
    return cortar(e, bloco, [
      caixa(m, e, 0, x1 + SOBRA, -canal / 2, canal / 2, PLACA_DA_GUIA, altura + SOBRA),
      cilindro(m, e, FURO_GUIA, [daPonta, -largura / 2 - SOBRA, zDoFuro], [daPonta, largura / 2 + SOBRA, zDoFuro]),
    ]);
  });
}
