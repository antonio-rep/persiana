import { describe, expect, it } from "vitest";
import { lerConfigDeReferencia, lerReferenciaDeMontagem } from "../../teste/referencia";
import { calcular } from "../nucleo/calcular";
import type { Geometria } from "../nucleo/calcular";
import { validarConfig } from "../nucleo/validacao";
import {
  DURACAO_TOTAL_MS,
  PASSO_MAXIMO_MS,
  QUADROS,
  T_DA_POSE,
  avancar,
  limitarT,
  poseComNome,
  poseEm,
  tDoQuadro,
  textoDaPose,
} from "./animacao";
import {
  alturaDaLamina,
  caixasDaMontagem,
  envolvente,
  envolventeDaCaixa,
  poseAberta,
  poseFechada,
  poseRecolhida,
  volumeDaMontagem,
} from "./montagem";

function geometriaDe(arquivo: "config.json" | "config_janela_233x144.json"): Geometria {
  const validada = validarConfig(lerConfigDeReferencia(arquivo));
  if (!validada.ok) throw new Error("config de referência inválida");
  const r = calcular(validada.config);
  if (!r.ok) throw new Error(`cálculo parou em ${r.erro.codigo}`);
  return r.g;
}

const REFERENCIA = lerReferenciaDeMontagem();
const CASOS = [
  ["config.json", "janela_exemplo"],
  ["config_janela_233x144.json", "janela_233x144"],
] as const;

/** O Blender guarda quadro e valor das chaves em precisão simples. */
const TOLERANCIA_MM = 2e-3;
const TOLERANCIA_RAD = 1e-6;

describe("linha do tempo", () => {
  it("mesmos quadros do montagem.blend exportado", () => {
    expect(QUADROS).toEqual(REFERENCIA.quadros);
  });

  it("t das poses: 0, 0,25 e 1", () => {
    expect(T_DA_POSE).toEqual({ fechada: 0, aberta: 0.25, recolhida: 1 });
    expect(tDoQuadro(101)).toBe(0.625);
  });
});

describe.each(CASOS)("%s contra as chaves de animação de saida/%s/montagem.blend", (arquivo, janela) => {
  const g = geometriaDe(arquivo);
  const chaves = REFERENCIA.janelas[janela].chaves_do_forro;

  it("uma lista de chaves por lâmina", () => {
    expect(chaves).toHaveLength(g.n_lam);
  });

  it("altura de cada lâmina no instante de cada chave, inclusive a do encosto da pilha", () => {
    let conferidas = 0;
    let comEncosto = 0;
    chaves.forEach((lamina, i) => {
      for (const [quadro, z] of lamina.z) {
        const pose = poseEm(g, tDoQuadro(quadro));
        expect(Math.abs(alturaDaLamina(g, i, pose.subida) - z)).toBeLessThanOrEqual(TOLERANCIA_MM);
        conferidas += 1;
      }
      if (lamina.z.length > 3) comEncosto += 1;
    });
    // Três chaves por lâmina, mais a do encosto nas que ficam no meio da pilha
    // (a de baixo sobe desde o início; a de cima não sai do lugar).
    expect(conferidas).toBe(3 * g.n_lam + comEncosto);
    expect(comEncosto).toBeGreaterThanOrEqual(g.n_lam - 3);
  });

  it("a chave do encosto de cada lâmina cai onde a pilha chega nela", () => {
    chaves.forEach((lamina, i) => {
      const doEncosto = lamina.z.filter(([quadro]) => quadro > QUADROS.aberta && quadro < QUADROS.recolhida);
      for (const [quadro] of doEncosto) {
        const { subida } = poseEm(g, tDoQuadro(quadro));
        // Nesse instante a lâmina de baixo subiu exatamente o que faltava para a pilha encostar.
        expect(Math.abs(subida - i * (g.passo - g.passo_pilha))).toBeLessThanOrEqual(2e-2);
      }
    });
  });

  it("giro de cada lâmina no instante de cada chave", () => {
    for (const lamina of chaves) {
      expect(lamina.giro_x.map(([quadro]) => quadro)).toEqual([QUADROS.fechada, QUADROS.aberta]);
      for (const [quadro, giro] of lamina.giro_x) {
        expect(Math.abs(poseEm(g, tDoQuadro(quadro)).angulo - giro)).toBeLessThanOrEqual(TOLERANCIA_RAD);
      }
    }
  });
});

describe("poseEm", () => {
  const g = geometriaDe("config_janela_233x144.json");

  it("nas três poses é igual às poses da F3.2", () => {
    expect(poseEm(g, T_DA_POSE.fechada)).toEqual(poseFechada(g));
    expect(poseEm(g, T_DA_POSE.aberta)).toEqual(poseAberta());
    expect(poseEm(g, T_DA_POSE.recolhida)).toEqual(poseRecolhida(g));
  });

  it("gira em linha reta de fechada a aberta, sem subir", () => {
    expect(poseEm(g, 0.125)).toEqual({ angulo: g.fech / 2, subida: 0 });
    expect(poseEm(g, 0.05).angulo).toBeCloseTo(g.fech * 0.8, 12);
  });

  it("sobe em linha reta de aberta a recolhida, sem girar", () => {
    expect(poseEm(g, 0.625)).toEqual({ angulo: 0, subida: g.subida / 2 });
    expect(poseEm(g, 0.4).subida).toBeCloseTo(g.subida * 0.2, 9);
  });

  it("contínua e monótona: ângulo nunca aumenta, subida nunca diminui", () => {
    let anterior = poseEm(g, 0);
    for (let k = 1; k <= 400; k++) {
      const atual = poseEm(g, k / 400);
      expect(atual.angulo).toBeLessThanOrEqual(anterior.angulo);
      expect(atual.subida).toBeGreaterThanOrEqual(anterior.subida);
      expect(anterior.angulo - atual.angulo).toBeLessThanOrEqual(g.fech / 100 + 1e-12);
      expect(atual.subida - anterior.subida).toBeLessThanOrEqual(g.subida / 300 + 1e-9);
      anterior = atual;
    }
  });

  it("fora de 0 a 1 ou inválido fica nos extremos", () => {
    expect(poseEm(g, -3)).toEqual(poseFechada(g));
    expect(poseEm(g, 7)).toEqual(poseRecolhida(g));
    expect(poseEm(g, Number.NaN)).toEqual(poseFechada(g));
    expect(poseEm(g, Number.POSITIVE_INFINITY)).toEqual(poseFechada(g));
  });

  it("em nenhum instante uma lâmina passa da de cima (o que a curva suavizada do Blender faz)", () => {
    for (let k = 0; k <= 200; k++) {
      const { subida } = poseEm(g, k / 200);
      for (let i = 1; i < g.n_lam; i++) {
        const vao = alturaDaLamina(g, i, subida) - alturaDaLamina(g, i - 1, subida);
        expect(vao).toBeGreaterThanOrEqual(g.passo_pilha - 1e-9);
        expect(vao).toBeLessThanOrEqual(g.passo + 1e-9);
      }
    }
  });
});

describe("volumeDaMontagem", () => {
  it.each(CASOS)("%s: contém a montagem em qualquer instante, com folga mínima", (arquivo) => {
    const g = geometriaDe(arquivo);
    const volume = volumeDaMontagem(g);
    // Girando, cada caixa passa um pouco da própria largura (meia diagonal
    // contra meia largura); a mais larga é a do passador.
    const folga =
      Math.max(
        Math.hypot(g.c, g.t) - g.c,
        Math.hypot(2 * g.wp, g.tp) - 2 * g.wp,
        Math.hypot(2 * g.wy, g.tp) - 2 * g.wy,
      ) /
        2 +
      1e-9;
    for (let k = 0; k <= 80; k++) {
      const caixa = envolvente(caixasDaMontagem(g, poseEm(g, k / 80)))!;
      for (let i = 0; i < 3; i++) {
        expect(caixa.min[i]!).toBeGreaterThanOrEqual(volume.min[i]! - folga);
        expect(caixa.max[i]!).toBeLessThanOrEqual(volume.max[i]! + folga);
      }
    }
  });

  it("vai do peitoril à verga (cabos) e de um batente ao outro", () => {
    const g = geometriaDe("config_janela_233x144.json");
    const volume = volumeDaMontagem(g);
    expect(volume.min[2]).toBe(0);
    // Os cabos vão até a verga; a travessa fica a folga de topo abaixo.
    expect(g.ncabos).toBeGreaterThan(0);
    expect(volume.max[2]).toBe(g.H);
    expect(g.z_tr + g.tr_alt).toBeLessThanOrEqual(g.H);
    expect(volume.min[0]).toBeCloseTo(g.afast, 9);
    expect(volume.max[0]).toBeCloseTo(g.W - g.afast, 9);
  });

  it("é a união das três poses", () => {
    const g = geometriaDe("config.json");
    const volume = volumeDaMontagem(g);
    for (const pose of [poseFechada(g), poseAberta(), poseRecolhida(g)]) {
      for (const caixa of caixasDaMontagem(g, pose)) {
        const e = envolventeDaCaixa(caixa);
        for (let i = 0; i < 3; i++) {
          expect(e.min[i]!).toBeGreaterThanOrEqual(volume.min[i]!);
          expect(e.max[i]!).toBeLessThanOrEqual(volume.max[i]!);
        }
      }
    }
  });
});

describe("limitarT", () => {
  it("prende em 0 a 1 e troca inválido por 0", () => {
    expect(limitarT(0.3)).toBe(0.3);
    expect(limitarT(-1)).toBe(0);
    expect(limitarT(2)).toBe(1);
    expect(limitarT(Number.NaN)).toBe(0);
    expect(limitarT(Number.NEGATIVE_INFINITY)).toBe(0);
  });
});

describe("avancar", () => {
  it("anda em velocidade constante na direção do alvo", () => {
    expect(avancar(0, 1, 40)).toBeCloseTo(40 / DURACAO_TOTAL_MS, 12);
    expect(avancar(1, 0, 40)).toBeCloseTo(1 - 40 / DURACAO_TOTAL_MS, 12);
  });

  it("chega exatamente no alvo, sem passar", () => {
    expect(avancar(0.249, 0.25, 50)).toBe(0.25);
    expect(avancar(0.251, 0.25, 50)).toBe(0.25);
    expect(avancar(0.25, 0.25, 50)).toBe(0.25);
  });

  it("passo de tempo é limitado: aba que voltou depois de 10 s anda um passo só", () => {
    expect(avancar(0, 1, 10_000)).toBeCloseTo(PASSO_MAXIMO_MS / DURACAO_TOTAL_MS, 12);
  });

  it.each([0, -16, Number.NaN, Number.POSITIVE_INFINITY])("tempo %s não move", (dt) => {
    expect(avancar(0.4, 1, dt)).toBe(0.4);
  });

  it("alvo e posição fora de 0 a 1 são presos", () => {
    expect(avancar(5, 9, 16)).toBe(1);
    expect(avancar(-2, -1, 16)).toBe(0);
  });

  it("termina: de fechada a recolhida em quadros de 16 ms leva perto de 4 s", () => {
    let t = 0;
    let quadros = 0;
    while (t !== 1) {
      t = avancar(t, 1, 16);
      quadros += 1;
      if (quadros > 1000) throw new Error("não terminou");
    }
    expect(quadros * 16).toBeGreaterThanOrEqual(DURACAO_TOTAL_MS);
    expect(quadros * 16).toBeLessThan(DURACAO_TOTAL_MS + 32);
  });
});

describe("poseComNome e textoDaPose", () => {
  it("reconhece as três poses exatas", () => {
    expect(poseComNome(0)).toBe("fechada");
    expect(poseComNome(0.25)).toBe("aberta");
    expect(poseComNome(1)).toBe("recolhida");
    expect(poseComNome(0.26)).toBeUndefined();
  });

  it.each([
    [0, "Fechada"],
    [0.25, "Aberta"],
    [1, "Recolhida"],
    [0.125, "Inclinada, 50% fechada"],
    [0.625, "Aberta, 50% recolhida"],
    [0.01, "Inclinada, 96% fechada"],
    [Number.NaN, "Fechada"],
  ])("t = %s: %s", (t, texto) => {
    expect(textoDaPose(t)).toBe(texto);
  });
});
