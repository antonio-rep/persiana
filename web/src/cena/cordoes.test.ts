/**
 * Cordões de elevação e de espaçamento (D41). O `montagem.blend` não os tem:
 * a prova é contra `g`, as medidas que furam passador e travessa no gerar.py.
 */
import { describe, expect, it } from "vitest";
import { lerConfigDeReferencia } from "../../teste/referencia";
import { calcular } from "../nucleo/calcular";
import type { Geometria } from "../nucleo/calcular";
import { validarConfig } from "../nucleo/validacao";
import { poseEm } from "./animacao";
import { corteDaEstacao, corteDaMontagem, estacaoDoCorte, planoDoCorte } from "./corte";
import {
  CORES,
  TIPOS_DE_CORDAO,
  alturaDaLamina,
  caixasDaMontagem,
  ehCordao,
  envolventeDaCaixa,
  poseAberta,
  poseFechada,
  poseRecolhida,
} from "./montagem";
import type { CaixaDaMontagem, Pose } from "./montagem";

const ARQUIVOS = ["config.json", "config_janela_233x144.json"] as const;

function geometriaDe(arquivo: (typeof ARQUIVOS)[number]): Geometria {
  const validada = validarConfig(lerConfigDeReferencia(arquivo));
  if (!validada.ok) throw new Error("config de referência inválida");
  const r = calcular(validada.config);
  if (!r.ok) throw new Error(`cálculo parou em ${r.erro.codigo}`);
  return r.g;
}

/** Pontas [y, z] de um trecho de cordão: o eixo Z da caixa, girado, vai da primeira à segunda. */
function pontas(c: CaixaDaMontagem): [[number, number], [number, number]] {
  const meio = c.tamanho[2] / 2;
  const dy = -Math.sin(c.giroX) * meio;
  const dz = Math.cos(c.giroX) * meio;
  return [
    [c.centro[1] - dy, c.centro[2] - dz],
    [c.centro[1] + dy, c.centro[2] + dz],
  ];
}

const deTipo = (caixas: readonly CaixaDaMontagem[], tipo: CaixaDaMontagem["tipo"]) =>
  caixas.filter((c) => c.tipo === tipo);

describe("tipos de cordão", () => {
  it("são elevação e espaçamento, com cor própria, diferente da do cabo guia", () => {
    expect([...TIPOS_DE_CORDAO]).toEqual(["elevacao", "espacamento"]);
    expect(ehCordao("elevacao")).toBe(true);
    expect(ehCordao("espacamento")).toBe(true);
    expect(ehCordao("cabo")).toBe(false);
    expect(ehCordao("forro")).toBe(false);
    for (const tipo of TIPOS_DE_CORDAO) {
      expect(CORES[tipo]).not.toEqual(CORES.cabo);
      for (const v of CORES[tipo]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
    expect(CORES.elevacao).not.toEqual(CORES.espacamento);
  });
});

describe.each(ARQUIVOS)("cordões de %s", (arquivo) => {
  const g = geometriaDe(arquivo);
  const nEst = g.est.length;
  const poses: readonly (readonly [string, Pose])[] = [
    ["fechada", poseFechada(g)],
    ["aberta", poseAberta()],
    ["recolhida", poseRecolhida(g)],
    ["meio do giro", poseEm(g, 0.1)],
    ["meio da subida", poseEm(g, 0.6)],
  ];

  it.each(poses)("%s: um de elevação por estação mais a descida; dois de espaçamento por estação", (_n, pose) => {
    const caixas = caixasDaMontagem(g, pose);
    expect(deTipo(caixas, "elevacao")).toHaveLength(nEst + 1);
    expect(deTipo(caixas, "espacamento")).toHaveLength(2 * nEst * g.n_lam);
  });

  it.each(poses)("%s: o de elevação vai do nó sob a lâmina de baixo ao fundo da travessa, no furo", (_n, pose) => {
    const elevacao = deTipo(caixasDaMontagem(g, pose), "elevacao");
    g.est.forEach(([x], k) => {
      const c = elevacao.find((e) => e.objeto === k)!;
      expect(c.giroX).toBe(0);
      expect(c.tamanho[0]).toBeCloseTo(g.cord_elev, 12);
      expect(c.tamanho[1]).toBeCloseTo(g.cord_elev, 12);
      expect(c.centro[0]).toBeCloseTo(x + g.dx_cord, 9);
      expect(c.centro[1]).toBeCloseTo(g.y_cord, 12);
      const e = envolventeDaCaixa(c);
      expect(e.max[2]).toBeCloseTo(g.z_tr, 9);
      expect(e.min[2]).toBeCloseTo(alturaDaLamina(g, 0, pose.subida) - g.tp / 2, 9);
      // Passa dentro do passador da estação, ao lado do cabo guia.
      expect(c.centro[0]).toBeGreaterThan(x - g.anel / 2);
      expect(c.centro[0]).toBeLessThan(x - g.anel / 2 + g.pass_comp);
      expect(c.centro[0]).toBeLessThan(x + g.dx_cabo);
      // E dentro da largura da travessa, onde está o furo.
      expect(g.y_cord).toBeGreaterThan(g.Y0);
      expect(g.y_cord).toBeLessThan(g.Y1);
    });
  });

  it("recolher encurta o cordão de elevação exatamente da subida; inclinar não muda", () => {
    const comprimento = (pose: Pose): number =>
      deTipo(caixasDaMontagem(g, pose), "elevacao").find((c) => c.objeto === 0)!.tamanho[2];
    expect(comprimento(poseFechada(g))).toBe(comprimento(poseAberta()));
    expect(comprimento(poseAberta()) - comprimento(poseRecolhida(g))).toBeCloseTo(g.subida, 9);
    expect(comprimento(poseRecolhida(g))).toBeGreaterThan(0);
    // Ao longo da subida, encurta sempre.
    let anterior = Infinity;
    for (let k = 0; k <= 40; k++) {
      const atual = comprimento(poseEm(g, 0.25 + (0.75 * k) / 40));
      expect(atual).toBeLessThanOrEqual(anterior);
      anterior = atual;
    }
  });

  it("a descida fica na roldana de saída, do fundo da travessa ao peitoril, igual em toda pose", () => {
    const descida = (pose: Pose) =>
      deTipo(caixasDaMontagem(g, pose), "elevacao").find((c) => c.objeto === nEst)!;
    const c = descida(poseFechada(g));
    expect(descida(poseAberta())).toEqual(c);
    expect(descida(poseRecolhida(g))).toEqual(c);
    expect(c.centro[0]).toBeCloseTo(g.xtr0 + 4, 9);
    expect(c.centro[1]).toBeCloseTo(g.y_saida, 12);
    const e = envolventeDaCaixa(c);
    expect(e.min[2]).toBe(0);
    expect(e.max[2]).toBeCloseTo(g.z_tr, 9);
    // Dentro da travessa em planta, antes da primeira estação, fora do perfil U.
    expect(g.y_saida).toBeGreaterThan(g.u_larg / 2);
    expect(g.y_saida).toBeLessThanOrEqual(g.Y1);
    expect(c.centro[0]).toBeLessThan(g.est[0]![0]);
  });

  it.each(poses)("%s: o de espaçamento vai de fenda em fenda e termina no olhal da travessa", (_n, pose) => {
    const espacamento = deTipo(caixasDaMontagem(g, pose), "espacamento");
    const cos = Math.cos(pose.angulo);
    const sen = Math.sin(pose.angulo);
    g.est.forEach(([x], k) => {
      [1, -1].forEach((lado, j) => {
        const trechos = espacamento.filter((c) => c.objeto === 2 * k + j);
        expect(trechos).toHaveLength(g.n_lam);
        trechos.forEach((c, i) => {
          expect(c.centro[0]).toBe(x);
          expect(c.tamanho[0]).toBeCloseTo(g.cord_esp, 12);
          expect(c.tamanho[1]).toBeCloseTo(g.cord_esp, 12);
          const [a, b] = pontas(c);
          // Começa na fenda da orelha da lâmina i: a `r_cord` do eixo, girando com ela.
          expect(a[0]).toBeCloseTo(lado * g.r_cord * cos, 9);
          expect(a[1]).toBeCloseTo(alturaDaLamina(g, i, pose.subida) + lado * g.r_cord * sen, 9);
          if (i + 1 < g.n_lam) {
            // Termina na fenda da lâmina de cima: trecho vertical.
            expect(b[0]).toBeCloseTo(a[0], 9);
            expect(b[1]).toBeCloseTo(
              alturaDaLamina(g, i + 1, pose.subida) + lado * g.r_cord * sen,
              9,
            );
          } else {
            // O último termina no olhal do espalhador, no fundo da travessa.
            expect(b[0]).toBeCloseTo(lado * g.r_cord, 9);
            expect(b[1]).toBeCloseTo(g.z_tr, 9);
          }
          // Sempre para cima: nenhuma lâmina passa da de cima nem da travessa.
          expect(b[1]).toBeGreaterThan(a[1]);
        });
      });
    });
    // A fenda fica na orelha do passador, e o olhal dentro do espalhador.
    expect(g.r_cord).toBeLessThan(g.wy);
    expect(g.r_cord).toBeGreaterThan(g.c / 2);
    expect(g.r_cord).toBeLessThan(g.espalha);
  });

  it("os cordões não mudam as outras caixas", () => {
    for (const [, pose] of poses) {
      const caixas = caixasDaMontagem(g, pose);
      const primeiro = caixas.findIndex((c) => ehCordao(c.tipo));
      // Vêm todos no fim da lista.
      expect(caixas.slice(primeiro).every((c) => ehCordao(c.tipo))).toBe(true);
      expect(caixas.slice(0, primeiro).some((c) => ehCordao(c.tipo))).toBe(false);
    }
  });

  it.each(poses)("%s: o corte da estação traz os cordões dela e nenhum outro", (_n, pose) => {
    const caixas = caixasDaMontagem(g, pose);
    const faces = corteDaEstacao(g, caixas);
    const exato = corteDaMontagem(
      caixas.filter((c) => !ehCordao(c.tipo)),
      planoDoCorte(g),
    );
    // As peças continuam cortadas pelo plano exato.
    expect(faces.filter((f) => !ehCordao(f.tipo))).toEqual(exato);

    const estacao = g.est.indexOf(estacaoDoCorte(g)! as (typeof g.est)[number]);
    expect(estacao).toBeGreaterThanOrEqual(0);
    const elevacao = faces.filter((f) => f.tipo === "elevacao");
    expect(elevacao).toHaveLength(1);
    expect(elevacao[0]!.objeto).toBe(estacao);
    const espacamento = faces.filter((f) => f.tipo === "espacamento");
    expect(espacamento).toHaveLength(2 * g.n_lam);
    expect(new Set(espacamento.map((f) => f.objeto))).toEqual(new Set([2 * estacao, 2 * estacao + 1]));
    // Projeção: a face do cordão de elevação é diâmetro × comprimento, em y_cord.
    const ys = elevacao[0]!.cantos.map(([y]) => y);
    expect(Math.min(...ys)).toBeCloseTo(g.y_cord - g.cord_elev / 2, 9);
    expect(Math.max(...ys)).toBeCloseTo(g.y_cord + g.cord_elev / 2, 9);
  });
});

describe("casos de borda", () => {
  it("sem estação não há cordão; sem lâmina não há cordão de espaçamento", () => {
    const g = geometriaDe("config.json");
    const semEstacao = caixasDaMontagem({ ...g, est: [] }, poseAberta());
    expect(semEstacao.some((c) => ehCordao(c.tipo))).toBe(false);
    const semLamina = caixasDaMontagem({ ...g, n_lam: 0 }, poseAberta());
    expect(semLamina.some((c) => c.tipo === "espacamento")).toBe(false);
    expect(corteDaEstacao({ ...g, est: [] }, semEstacao).some((f) => ehCordao(f.tipo))).toBe(false);
  });

  it("uma lâmina só: cada cordão de espaçamento é um trecho, da fenda ao olhal", () => {
    const g = { ...geometriaDe("config.json"), n_lam: 1 };
    const espacamento = caixasDaMontagem(g, poseFechada(g)).filter((c) => c.tipo === "espacamento");
    expect(espacamento).toHaveLength(2 * g.est.length);
    for (const c of espacamento) expect(pontas(c)[1][1]).toBeCloseTo(g.z_tr, 9);
  });
});
