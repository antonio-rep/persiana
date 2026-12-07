import { describe, expect, it } from "vitest";
import {
  hashDaMontagem,
  lerConfigDeReferencia,
  lerReferenciaDeMontagem,
} from "../../teste/referencia";
import type { ObjetoDaMontagem } from "../../teste/referencia";
import { calcular } from "../nucleo/calcular";
import type { Geometria } from "../nucleo/calcular";
import { validarConfig } from "../nucleo/validacao";
import type { Caixa } from "./enquadramento";
import {
  CORES,
  alturaDaLamina,
  caixasDaMontagem,
  ehCordao,
  envolvente,
  envolventeDaCaixa,
  poseAberta,
  poseFechada,
  poseRecolhida,
} from "./montagem";
import type { CaixaDaMontagem, Pose, TipoDeCaixa } from "./montagem";

/**
 * F3.2 (D38): as caixas da aplicação contra os objetos de
 * `saida/<janela>/montagem.blend`, exportados do Blender em
 * `web/teste/referencia_montagem.json`.
 */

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

const QUADROS = ["fechada", "aberta", "recolhida"] as const;
type Quadro = (typeof QUADROS)[number];

function poseDe(g: Geometria, quadro: Quadro): Pose {
  return quadro === "fechada" ? poseFechada(g) : quadro === "aberta" ? poseAberta() : poseRecolhida(g);
}

/** Caixa alinhada aos eixos de um objeto do Blender no quadro: os 8 cantos locais levados à montagem. */
function caixaDoObjeto(ob: ObjetoDaMontagem, quadro: Quadro): Caixa {
  const { posicao, matriz } = ob.quadros[quadro];
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const x of [ob.min[0], ob.max[0]]) {
    for (const y of [ob.min[1], ob.max[1]]) {
      for (const z of [ob.min[2], ob.max[2]]) {
        for (let i = 0; i < 3; i++) {
          const linha = matriz[i]!;
          const v = linha[0]! * x + linha[1]! * y + linha[2]! * z + posicao[i]!;
          min[i] = Math.min(min[i]!, v);
          max[i] = Math.max(max[i]!, v);
        }
      }
    }
  }
  return { min, max };
}

/** Tipo de caixa da aplicação para cada peça da montagem do Blender. */
function tipoDaPeca(peca: string): TipoDeCaixa | undefined {
  if (peca.startsWith("travessa_")) return "travessa";
  if (peca === "suporte_guia") return "suporte";
  if (peca === "eixo") return undefined; // dentro da travessa: fora da montagem simplificada
  return peca as TipoDeCaixa;
}

/** Ordem estável para casar as duas listas: por centro em X, depois Z, depois Y. */
function ordenar(caixas: Caixa[]): Caixa[] {
  const chave = (c: Caixa, i: number): number => Math.round(((c.min[i]! + c.max[i]!) / 2) * 100);
  return [...caixas].sort(
    (a, b) => chave(a, 0) - chave(b, 0) || chave(a, 2) - chave(b, 2) || chave(a, 1) - chave(b, 1),
  );
}

/** Caixas da aplicação de um tipo, uma por peça real (união das caixas da mesma peça). */
function porPeca(caixas: readonly CaixaDaMontagem[], tipo: TipoDeCaixa): Caixa[] {
  const grupos = new Map<number, CaixaDaMontagem[]>();
  for (const c of caixas) {
    if (c.tipo !== tipo) continue;
    grupos.set(c.objeto, [...(grupos.get(c.objeto) ?? []), c]);
  }
  return [...grupos.values()].map((grupo) => envolvente(grupo)!);
}

function esperarIguais(a: Caixa, b: Caixa, tolerancia: number): void {
  for (let i = 0; i < 3; i++) {
    expect(Math.abs(a.min[i]! - b.min[i]!)).toBeLessThanOrEqual(tolerancia);
    expect(Math.abs(a.max[i]! - b.max[i]!)).toBeLessThanOrEqual(tolerancia);
  }
}

/** O Blender guarda as malhas em precisão simples: 2 330 mm têm erro perto de 1e-4. */
const TOLERANCIA = 2e-3;

describe.each(CASOS)("%s contra saida/%s/montagem.blend", (arquivo, janela) => {
  const g = geometriaDe(arquivo);
  const objetos = REFERENCIA.janelas[janela].objetos;

  it("a referência é do montagem.blend que está em saida/ (onde ele existe)", () => {
    const hash = hashDaMontagem(janela);
    if (hash !== undefined) expect(REFERENCIA.janelas[janela].sha256_montagem_blend).toBe(hash);
  });

  it("só o eixo fica de fora, e nenhum tipo sobra", () => {
    const semTipo = new Set(objetos.filter((o) => tipoDaPeca(o.peca) === undefined).map((o) => o.peca));
    expect([...semTipo]).toEqual(["eixo"]);
    const daReferencia = new Set(objetos.map((o) => tipoDaPeca(o.peca)).filter((t) => t !== undefined));
    // Os cordões são da aplicação: o montagem.blend não os tem (D41).
    const daAplicacao = new Set(
      caixasDaMontagem(g, poseFechada(g))
        .map((c) => c.tipo)
        .filter((t) => !ehCordao(t)),
    );
    expect([...daAplicacao].sort()).toEqual([...daReferencia].sort());
  });

  describe.each(QUADROS)("quadro %s", (quadro) => {
    const caixas = caixasDaMontagem(g, poseDe(g, quadro));
    const doBlender = (tipo: TipoDeCaixa): Caixa[] =>
      ordenar(objetos.filter((o) => tipoDaPeca(o.peca) === tipo).map((o) => caixaDoObjeto(o, quadro)));

    it.each(["forro", "ponteira", "passador", "suporte", "perfil"] as const)(
      "%s: mesma quantidade e mesma caixa de cada peça",
      (tipo) => {
        const esperadas = doBlender(tipo);
        const obtidas = ordenar(porPeca(caixas, tipo));
        expect(obtidas).toHaveLength(esperadas.length);
        obtidas.forEach((caixa, i) => {
          esperarIguais(caixa, esperadas[i]!, TOLERANCIA);
        });
      },
    );

    it("cabo: mesma posição e altura; seção quadrada que contém o cabo redondo", () => {
      const esperadas = doBlender("cabo");
      const obtidas = ordenar(porPeca(caixas, "cabo"));
      expect(obtidas).toHaveLength(esperadas.length);
      expect(obtidas).toHaveLength(g.ncabos);
      obtidas.forEach((caixa, i) => {
        // O cabo do Blender é um prisma de 12 lados: a caixa dele é até 3,5% menor que o diâmetro.
        esperarIguais(caixa, esperadas[i]!, 0.035 * g.cabo + TOLERANCIA);
        for (const eixo of [0, 1]) {
          expect(caixa.min[eixo]!).toBeLessThanOrEqual(esperadas[i]!.min[eixo]! + TOLERANCIA);
          expect(caixa.max[eixo]!).toBeGreaterThanOrEqual(esperadas[i]!.max[eixo]! - TOLERANCIA);
        }
      });
    });

    it("travessa: a calha de cada segmento, dentro da peça do Blender (que tem línguas, orelhas e espalhadores)", () => {
      const esperadas = doBlender("travessa");
      const obtidas = ordenar(porPeca(caixas, "travessa"));
      expect(obtidas).toHaveLength(esperadas.length);
      expect(obtidas).toHaveLength(g.nt);
      obtidas.forEach((caixa, i) => {
        const peca = esperadas[i]!;
        for (let eixo = 0; eixo < 3; eixo++) {
          expect(caixa.min[eixo]!).toBeGreaterThanOrEqual(peca.min[eixo]! - TOLERANCIA);
          expect(caixa.max[eixo]!).toBeLessThanOrEqual(peca.max[eixo]! + TOLERANCIA);
        }
        // Em X só as línguas das pontas (primeiro e último segmento) passam da calha.
        const primeiro = i === 0;
        const ultimo = i === obtidas.length - 1;
        expect(caixa.min[0] - peca.min[0]).toBeCloseTo(primeiro ? g.tr_lingua : 0, 2);
        expect(peca.max[0] - caixa.max[0]).toBeCloseTo(ultimo ? g.tr_lingua : 0, 2);
        // Embaixo a calha é a peça; em cima a peça sobe a folga até a verga (orelhas).
        expect(caixa.min[2]).toBeCloseTo(peca.min[2], 2);
        expect(peca.max[2] - caixa.max[2]).toBeCloseTo(g.folga_topo, 2);
        // Dos lados, a peça só passa da calha pelas orelhas (14 mm da parede) e,
        // nos segmentos com estação, pelo espalhador dos cordões (até `espalha`).
        expect(peca.min[1]).toBeGreaterThanOrEqual(Math.min(caixa.min[1] - 14, -g.espalha) - TOLERANCIA);
        expect(peca.max[1]).toBeLessThanOrEqual(Math.max(caixa.max[1] + 14, g.espalha) + TOLERANCIA);
        expect(caixa.min[1]).toBeCloseTo(g.Y0 - g.tr_parede, 9);
        expect(caixa.max[1]).toBeCloseTo(g.Y1 + g.tr_parede, 9);
      });
    });

    it("tudo cabe na caixa da montagem do Blender, e a ocupa de ponta a ponta em X e Z", () => {
      const total = envolvente(caixas)!;
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (const ob of objetos) {
        const c = caixaDoObjeto(ob, quadro);
        for (let i = 0; i < 3; i++) {
          min[i] = Math.min(min[i]!, c.min[i]!);
          max[i] = Math.max(max[i]!, c.max[i]!);
        }
      }
      for (let i = 0; i < 3; i++) {
        expect(total.min[i]!).toBeGreaterThanOrEqual(min[i]! - TOLERANCIA);
        expect(total.max[i]!).toBeLessThanOrEqual(max[i]! + TOLERANCIA);
      }
      expect(total.min[0]).toBeCloseTo(min[0]!, 2);
      expect(total.max[0]).toBeCloseTo(max[0]!, 2);
      expect(total.min[2]).toBeCloseTo(min[2]!, 2);
    });
  });
});

describe("caixasDaMontagem", () => {
  const g = geometriaDe("config_janela_233x144.json");

  it("quantidades saem de g", () => {
    const caixas = caixasDaMontagem(g, poseFechada(g));
    const conta = (tipo: TipoDeCaixa): number => caixas.filter((c) => c.tipo === tipo).length;
    expect(conta("forro")).toBe(g.n_lam);
    expect(conta("ponteira")).toBe(2 * 2 * g.n_lam);
    expect(conta("passador")).toBe(g.est.length * g.n_lam);
    expect(conta("perfil")).toBe(2);
    expect(conta("suporte")).toBe(2 * 2 * g.sup_z.length);
    expect(conta("travessa")).toBe(g.nt);
    expect(conta("cabo")).toBe(g.ncabos);
  });

  it("travessa e ponteiras ficam fora do perfil U, às folgas declaradas da boca (D54)", () => {
    for (const arquivo of ["config.json", "config_janela_233x144.json"] as const) {
      const gj = geometriaDe(arquivo);
      const caixas = caixasDaMontagem(gj, poseFechada(gj));
      const emX = (c: CaixaDaMontagem): [number, number] => [
        c.centro[0] - c.tamanho[0] / 2,
        c.centro[0] + c.tamanho[0] / 2,
      ];
      const perfis = caixas.filter((c) => c.tipo === "perfil").map(emX);
      const bocaEsq = Math.min(...perfis.map(([, b]) => b));
      const bocaDir = Math.max(...perfis.map(([a]) => a));
      expect(bocaEsq, arquivo).toBeCloseTo(gj.boca, 9);
      expect(bocaDir, arquivo).toBeCloseTo(gj.W - gj.boca, 9);
      const travessas = caixas.filter((c) => c.tipo === "travessa").map(emX);
      expect(Math.min(...travessas.map(([a]) => a)) - bocaEsq, arquivo).toBeCloseTo(gj.tr_folga_ponta, 9);
      expect(bocaDir - Math.max(...travessas.map(([, b]) => b)), arquivo).toBeCloseTo(gj.tr_folga_ponta, 9);
      // Corpo da ponteira (a caixa larga; o pino é a estreita, que entra no perfil).
      const corpos = caixas.filter((c) => c.tipo === "ponteira" && c.tamanho[1] > gj.pino + 1).map(emX);
      expect(corpos).toHaveLength(2 * gj.n_lam);
      expect(Math.min(...corpos.map(([a]) => a)) - bocaEsq, arquivo).toBeCloseTo(gj.folga_p, 9);
      expect(bocaDir - Math.max(...corpos.map(([, b]) => b)), arquivo).toBeCloseTo(gj.folga_p, 9);
    }
  });

  it("todo tipo tem cor, com componentes de 0 a 1", () => {
    for (const caixa of caixasDaMontagem(g, poseFechada(g))) {
      const cor = CORES[caixa.tipo];
      expect(cor).toHaveLength(3);
      for (const v of cor) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });

  it("tamanhos positivos e números finitos em todas as poses", () => {
    for (const pose of [poseFechada(g), poseAberta(), poseRecolhida(g), { angulo: 0.3, subida: 200 }]) {
      for (const caixa of caixasDaMontagem(g, pose)) {
        for (const v of [...caixa.tamanho, ...caixa.centro, caixa.giroX]) {
          expect(Number.isFinite(v)).toBe(true);
        }
        for (const v of caixa.tamanho) expect(v).toBeGreaterThan(0);
      }
    }
  });

  it("só o que está na lâmina gira; o resto fica parado em qualquer pose", () => {
    const fixos = (pose: Pose) =>
      caixasDaMontagem(g, pose).filter(
        (c) => !["forro", "ponteira", "passador"].includes(c.tipo) && !ehCordao(c.tipo),
      );
    expect(fixos(poseFechada(g))).toEqual(fixos(poseRecolhida(g)));
    for (const c of fixos(poseFechada(g))) expect(c.giroX).toBe(0);
    for (const c of caixasDaMontagem(g, poseFechada(g))) {
      if (["forro", "ponteira", "passador"].includes(c.tipo)) expect(c.giroX).toBe(g.fech);
    }
  });

  it("sem cabos não há caixa de cabo", () => {
    const validada = validarConfig(lerConfigDeReferencia("config_janela_233x144.json"));
    if (!validada.ok) throw new Error("config inválida");
    const r = calcular({ ...validada.config, vao: { ...validada.config.vao, cabos: 0 } });
    if (!r.ok) throw new Error("cálculo parou");
    const caixas = caixasDaMontagem(r.g, poseFechada(r.g));
    expect(caixas.some((c) => c.tipo === "cabo")).toBe(false);
    expect(caixas.filter((c) => c.tipo === "forro")).toHaveLength(r.g.n_lam);
  });

  it("pose fora do intervalo ou inválida é presa aos extremos", () => {
    const fechada = caixasDaMontagem(g, poseFechada(g));
    expect(caixasDaMontagem(g, { angulo: 99, subida: -5 })).toEqual(fechada);
    const aberta = caixasDaMontagem(g, poseAberta());
    expect(caixasDaMontagem(g, { angulo: Number.NaN, subida: Number.NaN })).toEqual(aberta);
    expect(caixasDaMontagem(g, { angulo: -1, subida: 1e9 })).toEqual(
      caixasDaMontagem(g, poseRecolhida(g)),
    );
  });
});

describe("alturaDaLamina", () => {
  const g = geometriaDe("config_janela_233x144.json");

  it("baixada: uma lâmina a cada passo", () => {
    expect(alturaDaLamina(g, 0, 0)).toBe(g.z0);
    expect(alturaDaLamina(g, 5, 0)).toBeCloseTo(g.z0 + 5 * g.passo, 9);
  });

  it("subindo: a de cima só sai do lugar quando a pilha encosta nela", () => {
    const i = 3;
    const encosta = i * (g.passo - g.passo_pilha);
    expect(alturaDaLamina(g, i, encosta * 0.5)).toBeCloseTo(g.z0 + i * g.passo, 9);
    expect(alturaDaLamina(g, i, encosta + 10)).toBeCloseTo(g.z0 + i * g.passo + 10, 9);
  });

  it("recolhida: empilhadas no passo da pilha, sem passar da de cima", () => {
    const topo = alturaDaLamina(g, g.n_lam - 1, g.subida);
    for (let i = 1; i < g.n_lam; i++) {
      const delta = alturaDaLamina(g, i, g.subida) - alturaDaLamina(g, i - 1, g.subida);
      expect(delta).toBeCloseTo(g.passo_pilha, 6);
    }
    expect(topo).toBeGreaterThanOrEqual(g.z0 + (g.n_lam - 1) * g.passo - 1e-9);
  });
});

describe("envolventeDaCaixa", () => {
  const base: CaixaDaMontagem = {
    tipo: "forro",
    objeto: 0,
    tamanho: [10, 100, 8],
    centro: [5, 0, 50],
    giroX: 0,
  };

  it("sem giro é a própria caixa", () => {
    expect(envolventeDaCaixa(base)).toEqual({ min: [0, -50, 46], max: [10, 50, 54] });
  });

  it("giro de 90 graus troca largura e espessura", () => {
    const e = envolventeDaCaixa({ ...base, giroX: Math.PI / 2 });
    expect(e.min[1]).toBeCloseTo(-4, 9);
    expect(e.max[1]).toBeCloseTo(4, 9);
    expect(e.min[2]).toBeCloseTo(0, 9);
    expect(e.max[2]).toBeCloseTo(100, 9);
    expect([e.min[0], e.max[0]]).toEqual([0, 10]);
  });

  it("lista vazia não tem envolvente", () => {
    expect(envolvente([])).toBeUndefined();
  });
});
