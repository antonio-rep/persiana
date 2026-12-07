/**
 * Tamanho da maior montagem que os limites aceitam (F3.6, D42): prova que ela
 * cabe no teto de caixas da cena e que as contas de uma atualização são rápidas.
 */
import { describe, expect, it } from "vitest";
import { lerConfigDeReferencia } from "../../teste/referencia";
import { diagnosticar } from "../interface/diagnostico";
import { resumoDe } from "../interface/resumo";
import { calcular } from "../nucleo/calcular";
import type { Geometria } from "../nucleo/calcular";
import type { Config } from "../nucleo/config";
import { LIMITES } from "../nucleo/config";
import { validarConfig } from "../nucleo/validacao";
import { poseEm } from "./animacao";
import { corteDaEstacao, planoDoCorte, volumeDoCorte } from "./corte";
import { MAX_CAIXAS, caixasDaMontagem, poseFechada, volumeDaMontagem } from "./montagem";

function base(): Config {
  const validada = validarConfig(lerConfigDeReferencia("config_janela_233x144.json"));
  if (!validada.ok) throw new Error("config de referência inválida");
  return validada.config;
}

/** Maior vão, mais cabos, e a lâmina dada; sem dilatação, para o vão largo passar. */
function configGrande(lamina: Partial<Config["lamina"]>): Config {
  const c = base();
  return {
    ...c,
    vao: {
      ...c.vao,
      largura: LIMITES.vao.largura.max,
      altura: LIMITES.vao.altura.max,
      cabos: LIMITES.vao.cabos.max,
    },
    lamina: {
      ...c.lamina,
      regua_comprimento: LIMITES.lamina.regua_comprimento.max,
      variacao_temperatura_c: 0,
      ...lamina,
    },
  };
}

function geometria(config: Config): Geometria | undefined {
  const v = validarConfig(config);
  if (!v.ok) return undefined;
  const r = calcular(v.config);
  return r.ok ? r.g : undefined;
}

/**
 * A pior achada na varredura abaixo: passo de 15 mm, 254 lâminas, 9 estações.
 * Não é uma persiana sensata, mas os limites a aceitam.
 */
const PIOR = configGrande({
  largura: 105,
  regua_largura: 105,
  espessura: 8,
  sobreposicao_min: 80,
  angulo_fechada_graus: 65,
});

describe("maior montagem dentro dos limites", () => {
  it("a pior configuração conhecida tem 254 lâminas e 8210 caixas", () => {
    const g = geometria(PIOR)!;
    expect(g.n_lam).toBe(254);
    expect(g.est.length).toBe(9);
    const caixas = caixasDaMontagem(g, poseFechada(g));
    expect(caixas).toHaveLength(8210);
    // Fixas, mais por lâmina: tira, 4 da ponteira, passador e 2 trechos de cordão por estação.
    const porLamina = 1 + 4 + 3 * g.est.length;
    expect(caixas.length - porLamina * g.n_lam).toBeLessThan(100);
  });

  it("varredura de lâmina no maior vão: nenhuma passa da pior conhecida, e todas cabem com folga", () => {
    let maximo = 0;
    let validas = 0;
    for (let largura = LIMITES.lamina.largura.min; largura <= LIMITES.lamina.largura.max; largura += 5) {
      for (const sobreposicao_min of [1, 5, 10, 20, 30, 40, 60, 80, 100]) {
        for (const angulo_fechada_graus of [45, 55, 65, 70, 80]) {
          for (const espessura of [4, 8, 15]) {
            const g = geometria(
              configGrande({
                largura,
                regua_largura: largura,
                espessura,
                sobreposicao_min,
                angulo_fechada_graus,
              }),
            );
            if (g === undefined) continue;
            validas += 1;
            maximo = Math.max(maximo, caixasDaMontagem(g, poseFechada(g)).length);
          }
        }
      }
    }
    expect(validas).toBeGreaterThan(200);
    expect(maximo).toBe(8210);
    // Folga de seis vezes sobre o teto da cena: campos fora da varredura não chegam lá.
    expect(maximo * 6).toBeLessThan(MAX_CAIXAS);
  });

  it("as contas de uma atualização da pior montagem cabem num quadro folgado", () => {
    const entrada = JSON.parse(JSON.stringify(PIOR)) as Record<string, unknown>;
    const medir = (f: () => void): number => {
      // Mediana de várias passadas: a primeira paga a compilação.
      const tempos: number[] = [];
      for (let i = 0; i < 9; i++) {
        const t0 = performance.now();
        f();
        tempos.push(performance.now() - t0);
      }
      return tempos.sort((a, b) => a - b)[4]!;
    };
    let g: Geometria | undefined;
    // Mudança de campo: validar, calcular, resumo, volumes e o desenho da pose.
    const campo = medir(() => {
      const d = diagnosticar(entrada);
      g = d.g;
      if (g === undefined) throw new Error("a pior configuração deixou de ser válida");
      resumoDe(g);
      volumeDaMontagem(g);
      planoDoCorte(g);
      volumeDoCorte(g);
      corteDaEstacao(g, caixasDaMontagem(g, poseEm(g, 0)));
    });
    // Quadro da animação: só as caixas e o corte da pose.
    const quadro = medir(() => {
      corteDaEstacao(g!, caixasDaMontagem(g!, poseEm(g!, 0.6)));
    });
    // Tetos largos (máquina de integração lenta); os valores medidos estão em D42.
    expect(campo).toBeLessThan(250);
    expect(quadro).toBeLessThan(50);
  });
});
