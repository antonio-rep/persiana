import type { GAltura } from "./altura";
import type { GBase } from "./base";
import type { Contexto } from "./erros";
import type { GGuia } from "./guia";
import type { GLargura } from "./largura";
import { fixo, geral } from "./python";
import type { GTravessa } from "./travessa";

/** Rendimento de cada roldana do cordão de elevação (constante do gerar.py). */
export const RENDIMENTO_ROLDANA = 0.88;

/**
 * Parte 4b do `calcular()` do gerar.py (linhas 379 a 420): estimativas
 * estruturais, cabo guia, força de puxada e profundidade do conjunto. Só
 * avisa, nunca interrompe.
 */
export interface GEstimativas {
  /** maior vão entre cordões de espaçamento */
  vao_peso: number;
  /** maior vão entre pinos e cabos */
  vao_vento: number;
  /** flecha da lâmina horizontal, pelo peso próprio */
  flecha_peso: number;
  /** flecha da lâmina fechada, com vento de frente */
  flecha_vento: number;
  /** quanto cada cabo cede no meio da altura, com vento */
  flecha_cabo: number;
  /** tira mais ponteiras e passadores, em kg */
  massa_lamina: number;
  massa_cortina: number;
  /** força para recolher, em kgf */
  forca_puxar: number;
  /** profundidade ocupada pelo conjunto */
  prof: number;
}

/** Maior diferença entre vizinhos de uma lista crescente com 2 ou mais itens. */
function maiorIntervalo(pontos: readonly number[]): number {
  let maior = Number.NEGATIVE_INFINITY;
  for (let i = 0; i + 1 < pontos.length; i++) {
    maior = Math.max(maior, pontos[i + 1]! - pontos[i]!);
  }
  return maior;
}

export function calcularEstimativas(
  g: GBase & GGuia & GTravessa & GLargura & GAltura,
  ctx: Contexto,
): GEstimativas {
  // Viga biapoiada entre apoios vizinhos, sem fluência: só as duas cascas da
  // tira oca contam para a inércia.
  const inercia = 2 * g.c * g.forro_casca * ((g.t - g.forro_casca) / 2) ** 2;
  const q_peso = g.forro_m2 * g.c * 1e-6 * 9.81;
  const q_vento = g.pressao_vento * 1e-6 * g.passo;
  const vao_peso = maiorIntervalo(g.est.map(([x]) => x));
  const apoios = [
    g.x0 + g.canal,
    ...g.est.filter(([, cabo]) => cabo).map(([x]) => x + g.dx_cabo),
    g.W - g.x0 - g.canal,
  ];
  const vao_vento = maiorIntervalo(apoios);
  const k = 5 / (384 * g.E * inercia);
  const flecha_peso = k * q_peso * vao_peso ** 4;
  const flecha_vento = k * q_vento * vao_vento ** 4;
  if (flecha_vento > g.passo / 3) {
    ctx.avisos.push({
      codigo: "flecha_por_vento",
      mensagem:
        `Flecha por vento estimada em ${fixo(flecha_vento, 1)} mm por lâmina fechada. ` +
        "Aumente vao.cabos.",
      valores: { flecha: flecha_vento },
    });
  }
  if (flecha_peso > g.passo / 10) {
    ctx.avisos.push({
      codigo: "flecha_por_peso",
      mensagem:
        `Flecha por peso próprio estimada em ${fixo(flecha_peso, 1)} mm. Aumente vao.cabos.`,
      valores: { flecha: flecha_peso },
    });
  }
  if (g.fresta < 10) {
    ctx.avisos.push({
      codigo: "fresta_pequena",
      mensagem: `Passagem de ar de apenas ${fixo(g.fresta, 1)} mm com lâminas abertas.`,
      valores: { fresta: g.fresta },
    });
  }

  // Cabo guia: cede no meio da altura sob o vento que as lâminas fechadas recebem.
  let flecha_cabo = 0.0;
  if (g.ncabos !== 0) {
    const altura_livre = g.z_tr / 1000;
    const carga = ((g.pressao_vento * g.Wm) / 1000) * altura_livre; // N sobre um cabo
    flecha_cabo = ((carga * altura_livre) / (8 * g.tensao)) * 1000;
    if (flecha_cabo > 30) {
      ctx.avisos.push({
        codigo: "cabo_cede_com_vento",
        mensagem:
          `Com vento de ${geral(g.pressao_vento)} Pa e lâminas fechadas cada cabo cede cerca de ` +
          `${fixo(flecha_cabo, 0)} mm no meio da altura: recolher a persiana antes de vento forte.`,
        valores: { pressao: g.pressao_vento, flecha: flecha_cabo },
      });
    }
  }

  // Peso a levantar e força no cordão: cada cordão passa por duas roldanas.
  const massa_lamina = g.forro_m2 * g.c * g.Lf * 1e-6 + 0.03;
  const massa_cortina = g.n_lam * massa_lamina + (g.lastro_kg_m * g.Lf) / 1000;
  const forca_puxar = massa_cortina / RENDIMENTO_ROLDANA ** 2;
  if (forca_puxar > 6) {
    ctx.avisos.push({
      codigo: "puxada_pesada",
      mensagem:
        `Puxada estimada de ${fixo(forca_puxar, 0)} kgf para recolher a cortina de ` +
        `${fixo(massa_cortina, 1)} kg: montar um moitão 2:1 nos cordões de elevação ` +
        "(ver ferragens) para cair pela metade.",
      valores: { forca: forca_puxar, massa: massa_cortina },
    });
  }

  const y_min = Math.min(-g.espalha, g.Y0 - g.tr_parede - 14);
  const y_max = Math.max(g.espalha, g.Y1 + g.tr_parede + 14);
  const prof = y_max - y_min;
  if (prof > g.D) {
    ctx.avisos.push({
      codigo: "mais_fundo_que_o_vao",
      mensagem:
        `O conjunto ocupa ${fixo(prof, 0)} mm de profundidade, mais que o vão ` +
        `(${String(g.D)} mm); vai sobressair.`,
      valores: { profundidade: prof, vao: g.D },
    });
  }

  return {
    vao_peso, vao_vento, flecha_peso, flecha_vento, flecha_cabo,
    massa_lamina, massa_cortina, forca_puxar, prof,
  };
}
