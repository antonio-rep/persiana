import { describe, expect, it } from "vitest";
import { geometriaDaVariacao, geometriaDeReferencia } from "../../teste/comparacao";
import { lerReferenciaDePecas } from "../../teste/referencia";
import { PECAS_DO_GERAR_PY, ehPedido } from "./protocolo";
import {
  arquivoDaPedida,
  arredondar3,
  orelhasDoSegmento,
  pecasDaConfiguracao,
  pedidaDaLista,
  posicaoDaOrelha,
  proibidosDoSegmento,
  segmentoSemOrelha,
  segmentosDaTravessa,
} from "./segmentos";

const REFERENCIA = lerReferenciaDePecas();
const VARIACOES = REFERENCIA.variacoes.map((v) => [v.nome, v] as const);
const g = geometriaDeReferencia("config_janela_233x144.json");

describe("arredondar3 (round(x, 3) do Python)", () => {
  // Conferido no Python 3: round(0.0625, 3) == 0.062, round(0.1875, 3) == 0.188,
  // round(2.6745, 3) == 2.675 (o float é um pouco maior), round(-0.0625, 3) == -0.062.
  it.each([
    [0.0625, 0.062],
    [0.1875, 0.188],
    [2.6745, 2.675],
    [-0.0625, -0.062],
    [123.4564999, 123.456],
    [123.4565001, 123.457],
    [0, 0],
    [15.5, 15.5],
  ])("%f -> %f", (x, esperado) => {
    expect(arredondar3(x)).toBe(esperado);
  });
});

describe("segmentosDaTravessa", () => {
  it.each(VARIACOES)("%s: mesmos arquivos e quantidades do construir(g) do gerar.py", (_nome, variacao) => {
    const gv = geometriaDaVariacao(variacao);
    const { grupos, grupoDaPosicao } = segmentosDaTravessa(gv);
    const daReferencia = Object.entries(variacao.pecas)
      .filter(([arquivo]) => /^travessa_\d+$/.test(arquivo))
      .map(([arquivo, p]) => [arquivo, p.quantidade]);
    expect(grupos.map((grupo) => [grupo.arquivo, grupo.quantidade])).toEqual(daReferencia);

    // Coerência interna: toda posição está em exatamente um grupo.
    expect(grupoDaPosicao).toHaveLength(gv.nt);
    expect(grupos.reduce((soma, grupo) => soma + grupo.quantidade, 0)).toBe(gv.nt);
    const posicoes = grupos.flatMap((grupo) => grupo.posicoes).sort((a, b) => a - b);
    expect(posicoes).toEqual(Array.from({ length: gv.nt }, (_, i) => i + 1));
    for (const grupo of grupos) {
      expect(grupo.quantidade).toBe(grupo.posicoes.length);
      for (const posicao of grupo.posicoes) expect(grupoDaPosicao[posicao - 1]).toBe(grupo.segmento);
      expect(grupo.pontaEsq).toBe(grupo.posicoes.includes(1));
      expect(grupo.pontaDir).toBe(grupo.posicoes.includes(gv.nt));
      for (const [x] of grupo.estacoes) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(gv.Ltseg);
      }
    }
    // Toda estação cai em algum segmento.
    const estacoes = grupos.reduce((soma, grupo) => soma + grupo.quantidade * grupo.estacoes.length, 0);
    expect(estacoes).toBe(gv.est_local.length);
    // O primeiro grupo é o da ponta esquerda.
    expect(grupos[0]?.pontaEsq).toBe(true);
  });

  it("um segmento só é ponta esquerda e direita ao mesmo tempo", () => {
    const { grupos } = segmentosDaTravessa({ nt: 1, Ltseg: 250, est_local: [[100, false], [180, true]] });
    expect(grupos).toEqual([
      {
        segmento: 1,
        arquivo: "travessa_1",
        quantidade: 1,
        posicoes: [1],
        pontaEsq: true,
        pontaDir: true,
        estacoes: [[100, false], [180, true]],
      },
    ]);
  });

  it("segmentos do meio sem estação caem no mesmo grupo; estação com e sem cabo, não", () => {
    const { grupos, grupoDaPosicao } = segmentosDaTravessa({
      nt: 6,
      Ltseg: 100,
      est_local: [[150, false], [450, true]],
    });
    expect(grupoDaPosicao).toEqual([1, 2, 3, 3, 4, 5]);
    expect(grupos.map((grupo) => grupo.quantidade)).toEqual([1, 1, 2, 1, 1]);
    expect(grupos[1]?.estacoes).toEqual([[50, false]]);
    expect(grupos[3]?.estacoes).toEqual([[50, true]]);
  });

  it("posições que diferem menos de 0,0005 mm caem no mesmo grupo", () => {
    const { grupos } = segmentosDaTravessa({
      nt: 4,
      Ltseg: 100,
      est_local: [[150.0001, false], [250.0003, false]],
    });
    expect(grupos.map((grupo) => grupo.quantidade)).toEqual([1, 2, 1]);
    expect(grupos[1]?.estacoes).toEqual([[50, false]]);
  });

  it.each([
    ["nt zero", { nt: 0, Ltseg: 100, est_local: [] }],
    ["nt fracionário", { nt: 2.5, Ltseg: 100, est_local: [] }],
    ["nt enorme", { nt: 1e6, Ltseg: 100, est_local: [] }],
    ["Ltseg zero", { nt: 2, Ltseg: 0, est_local: [] }],
    ["Ltseg NaN", { nt: 2, Ltseg: Number.NaN, est_local: [] }],
  ])("recusa %s", (_nome, campos) => {
    expect(() => segmentosDaTravessa(campos)).toThrow(/travessa:/);
  });
});

describe("posicaoDaOrelha", () => {
  it("sem zona proibida, fica no candidato par mais perto do alvo", () => {
    expect(posicaoDaOrelha(200, [], 50)).toBe(50);
    expect(posicaoDaOrelha(200, [], 51)).toBe(50); // empate: fica o primeiro achado
    expect(posicaoDaOrelha(200, [], 51.1)).toBe(52);
    expect(posicaoDaOrelha(200, [], 0)).toBe(16);
    expect(posicaoDaOrelha(200, [], 500)).toBe(184);
  });

  it("guarda 9 mm de cada zona ocupada (limite exato é aceito)", () => {
    // Zona [40, 60]: proibido de 31 a 69, exclusive.
    expect(posicaoDaOrelha(200, [[40, 60]], 50)).toBe(30);
    expect(posicaoDaOrelha(200, [[40, 61]], 56)).toBe(70);
    expect(posicaoDaOrelha(200, [[41, 61]], 50)).toBe(32);
  });

  it("sem candidato devolve undefined", () => {
    expect(posicaoDaOrelha(31, [], 10)).toBeUndefined();
    expect(posicaoDaOrelha(100, [[-50, 150]], 50)).toBeUndefined();
    expect(posicaoDaOrelha(Number.NaN, [], 50)).toBeUndefined();
    expect(posicaoDaOrelha(100, [], Number.NaN)).toBeUndefined();
  });

  it("comprimento de 32 mm tem um candidato só", () => {
    expect(posicaoDaOrelha(32, [], 8)).toBe(16);
  });
});

describe("orelhas dos segmentos", () => {
  it("zonas proibidas: pontas e estações, na ordem do gerar.py", () => {
    expect(proibidosDoSegmento(g, 200, true, false, [[100, true]])).toEqual([
      [-50, g.tr_bloco + 22],
      [100 - g.pe, 100 + g.pd],
    ]);
    expect(proibidosDoSegmento(g, 200, false, true, [])).toEqual([[200 - g.tr_bloco - 2, 250]]);
    expect(proibidosDoSegmento(g, 200, false, false, [])).toEqual([]);
  });

  it.each(VARIACOES)("%s: todo segmento tem lugar para as duas orelhas", (_nome, variacao) => {
    const gv = geometriaDaVariacao(variacao);
    expect(segmentoSemOrelha(gv)).toBeUndefined();
    for (const grupo of segmentosDaTravessa(gv).grupos) {
      const o = orelhasDoSegmento(gv, gv.Ltseg, grupo.pontaEsq, grupo.pontaDir, grupo.estacoes);
      if (!o.ok) throw new Error(o.mensagem);
      const proibidos = proibidosDoSegmento(gv, gv.Ltseg, grupo.pontaEsq, grupo.pontaDir, grupo.estacoes);
      for (const x of [o.externa, o.interna]) {
        expect(x).toBeGreaterThanOrEqual(16);
        expect(x).toBeLessThanOrEqual(gv.Ltseg - 16);
        expect(x % 2).toBe(0);
        for (const [a, b] of proibidos) expect(x <= a - 9 || x >= b + 9).toBe(true);
      }
      // Sem nada no caminho, as orelhas ficam perto de 1/4 e de 3/4.
      if (proibidos.length === 0) {
        expect(Math.abs(o.externa - gv.Ltseg / 4)).toBeLessThanOrEqual(1);
        expect(Math.abs(o.interna - (3 * gv.Ltseg) / 4)).toBeLessThanOrEqual(1);
      }
    }
  });

  it("segmento todo ocupado é recusado com a mensagem do gerar.py", () => {
    const o = orelhasDoSegmento(g, 100, true, true, [[50, true]]);
    expect(o.ok).toBe(false);
    if (o.ok) return;
    expect(o.mensagem.normalize("NFD").replace(/[̀-ͯ]/g, "")).toBe(
      "segmento de travessa sem espaco para a orelha de fixacao na verga",
    );
  });
});

describe("pecasDaConfiguracao", () => {
  it.each(VARIACOES)("%s: mesmos arquivos, na mesma ordem e quantidade, do gerar.py", (_nome, variacao) => {
    const lista = pecasDaConfiguracao(geometriaDaVariacao(variacao));
    expect(lista.map((p) => [p.arquivo, p.quantidade])).toEqual(
      Object.entries(variacao.pecas).map(([arquivo, p]) => [arquivo, p.quantidade]),
    );
    expect(new Set(lista.map((p) => p.arquivo)).size).toBe(lista.length);
    for (const p of lista) {
      expect(p.segmento !== undefined).toBe(/^travessa_\d+$/.test(p.arquivo));
      if (p.segmento !== undefined) expect(p.arquivo).toBe(`travessa_${p.segmento}`);
    }
  });

  it.each(VARIACOES)("%s: toda linha da lista é peça que se pode pedir, com o mesmo nome de arquivo", (_nome, variacao) => {
    const lista = pecasDaConfiguracao(geometriaDaVariacao(variacao));
    for (const item of lista) {
      const pedida = pedidaDaLista(item);
      expect(arquivoDaPedida(pedida)).toBe(item.arquivo);
      expect(ehPedido({ tipo: "peca", id: 1, ...pedida, config: {} }), item.arquivo).toBe(true);
    }
    // A ordem da lista é a do protocolo; gabaritos não entram nela (D50).
    const nomes = lista.map((item) => pedidaDaLista(item).peca);
    expect(nomes.filter((nome, i) => nome !== nomes[i - 1])).toEqual([...PECAS_DO_GERAR_PY]);
  });

  it("pedidaDaLista recusa nome fora do protocolo", () => {
    expect(() => pedidaDaLista({ arquivo: "outra", quantidade: 1 })).toThrow(/fora do protocolo/);
    expect(() => pedidaDaLista({ arquivo: "travessa", quantidade: 1 })).toThrow(/segmento/);
    expect(() => pedidaDaLista({ arquivo: "travessa_0", quantidade: 1, segmento: 0 })).toThrow(/segmento/);
    expect(() => pedidaDaLista({ arquivo: "__proto__", quantidade: 1 })).toThrow(/fora do protocolo/);
  });

  it("travessa de um segmento só não tem emenda", () => {
    const lista = pecasDaConfiguracao({ ...g, nt: 1, Ltseg: g.Lt });
    expect(lista.some((p) => p.arquivo === "emenda_travessa")).toBe(false);
    expect(lista.filter((p) => p.segmento !== undefined)).toHaveLength(1);
  });
});
