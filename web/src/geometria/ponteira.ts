import type { Manifold, ManifoldToplevel } from "manifold-3d";
import type { GBase } from "../nucleo/calculo/base";
import { caixa, construir, cortar, torneado, unir } from "./primitivas";

/**
 * Medidas da ponteira, em mm. Os nomes entre parênteses são os campos de `g`
 * no gerar.py; `medidasDaPonteira` faz a conversão.
 */
export interface MedidasPonteira {
  /** largura da lâmina (g.c) */
  laminaLargura: number;
  /** espessura da lâmina (g.t) */
  laminaEspessura: number;
  /** folga de encaixe por lado, na espessura (g.folga) */
  folgaEncaixe: number;
  /** folga lateral da tira no bolso, por lado (g.fw) */
  folgaLateral: number;
  /** parede da luva (g.pp) */
  parede: number;
  /** fundo da luva (g.pf) */
  fundo: number;
  /** profundidade do bolso (g.bolso) */
  bolso: number;
  /** diâmetro do pino (g.pino) */
  pinoDiametro: number;
  /** comprimento do pino (g.pino_comp) */
  pinoComprimento: number;
}

/** Medidas da ponteira a partir da geometria calculada (`calcular()`). */
export function medidasDaPonteira(
  g: Pick<GBase, "c" | "t" | "folga" | "fw" | "pp" | "pf" | "bolso" | "pino" | "pino_comp">,
): MedidasPonteira {
  return {
    laminaLargura: g.c,
    laminaEspessura: g.t,
    folgaEncaixe: g.folga,
    folgaLateral: g.fw,
    parede: g.pp,
    fundo: g.pf,
    bolso: g.bolso,
    pinoDiametro: g.pino,
    pinoComprimento: g.pino_comp,
  };
}

function conferir(d: MedidasPonteira): void {
  for (const [nome, valor] of Object.entries(d)) {
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
      throw new Error(`ponteira: ${nome} deve ser um número positivo`);
    }
  }
  const espessuraExterna = d.laminaEspessura + 2 * d.folgaEncaixe + 2 * d.parede;
  // Mesma regra do gerar.py: pino pelo menos 1 mm menor que a espessura externa.
  if (d.pinoDiametro > espessuraExterna - 1) {
    throw new Error(
      "ponteira: pinoDiametro deve ser pelo menos 1 mm menor que a espessura da ponteira",
    );
  }
  // O topo do pino tem diâmetro pino - 2 e a parte reta vai até comprimento - 1.
  if (d.pinoDiametro <= 2) {
    throw new Error("ponteira: pinoDiametro deve ser maior que 2");
  }
  if (d.pinoComprimento <= 2.2) {
    throw new Error("ponteira: pinoComprimento deve ser maior que 2,2");
  }
}

/**
 * Luva da ponta da lâmina. Coordenadas de impressão, como no gerar.py:
 * X = largura da lâmina, Y = espessura, Z = eixo da lâmina; boca do bolso em
 * Z = 0 e pino para cima.
 *
 * O chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function ponteira(m: ManifoldToplevel, d: MedidasPonteira): Manifold {
  conferir(d);
  const espessura = d.laminaEspessura + 2 * d.folgaEncaixe + 2 * d.parede; // g.tp
  const altura = d.fundo + d.bolso; // g.hb_p
  const meiaLargura = d.laminaLargura / 2 + d.folgaLateral + d.parede; // g.wp
  const meioBolsoX = d.laminaLargura / 2 + d.folgaLateral;
  const meioBolsoY = d.laminaEspessura / 2 + d.folgaEncaixe;
  // Base do pino menor que a espessura: não tangencia as faces da luva.
  const cone = Math.min(d.pinoDiametro + 3, espessura - 1);

  return construir((e) => {
    const corpo = caixa(m, e, -meiaLargura, meiaLargura, -espessura / 2, espessura / 2, 0, altura);
    const vazio = caixa(m, e, -meioBolsoX, meioBolsoX, -meioBolsoY, meioBolsoY, -1, d.bolso);
    const luva = cortar(e, corpo, vazio);
    const pino = torneado(m, e, [
      [cone, altura - 0.2],
      [d.pinoDiametro, altura + 1.2],
      [d.pinoDiametro, altura + d.pinoComprimento - 1],
      [d.pinoDiametro - 2, altura + d.pinoComprimento],
    ]);
    return unir(e, luva, pino);
  });
}
