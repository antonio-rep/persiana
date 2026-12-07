import { describe, expect, it } from "vitest";
import {
  MAX_SEGMENTOS,
  MAX_VERTICES,
  PECAS,
  ehPedido,
  ehResposta,
  ehSegmento,
  pecaPedida,
} from "./protocolo";

describe("ehPedido", () => {
  it("aceita pedido de peça conhecida", () => {
    expect(ehPedido({ tipo: "peca", id: 0, peca: "ponteira", config: {} })).toBe(true);
    expect(ehPedido({ tipo: "peca", id: 7, peca: "ponteira", config: {} })).toBe(true);
  });

  it.each([
    null,
    undefined,
    "peca",
    42,
    [],
    {},
    { tipo: "peca", peca: "ponteira", config: {} },
    { tipo: "peca", id: "1", peca: "ponteira", config: {} },
    { tipo: "peca", id: -1, peca: "ponteira", config: {} },
    { tipo: "peca", id: 1.5, peca: "ponteira", config: {} },
    { tipo: "peca", id: Number.NaN, peca: "ponteira", config: {} },
    { tipo: "peca", id: 1, config: {} },
    { tipo: "peca", id: 1, peca: "ponteira" },
    { tipo: "peca", id: 1, peca: "ponteira", config: null },
    { tipo: "peca", id: 1, peca: "ponteira", config: [] },
    { tipo: "peca", id: 1, peca: "ponteira", config: "{}" },
    { tipo: "peca", id: 1, peca: "desconhecida" },
    { tipo: "peca", id: 1, peca: "__proto__" },
    { tipo: "peca", id: 1, peca: 3 },
    { tipo: "outro", id: 1, peca: "ponteira", config: {} },
  ])("recusa %j", (valor) => {
    expect(ehPedido(valor)).toBe(false);
  });

  it("travessa: aceita só com segmento inteiro de 1 ao teto", () => {
    const com = (segmento: unknown): unknown => ({
      tipo: "peca",
      id: 1,
      peca: "travessa",
      segmento,
      config: {},
    });
    expect(ehPedido(com(1))).toBe(true);
    expect(ehPedido(com(MAX_SEGMENTOS))).toBe(true);
    for (const ruim of [
      undefined,
      null,
      0,
      -1,
      1.5,
      MAX_SEGMENTOS + 1,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      "1",
      [1],
      {},
      true,
    ]) {
      expect(ehPedido(com(ruim)), String(ruim)).toBe(false);
    }
    expect(ehPedido({ tipo: "peca", id: 1, peca: "travessa", config: {} })).toBe(false);
  });

  it("travessa: segmento herdado do protótipo não vale", () => {
    const herdado: unknown = Object.assign(Object.create({ segmento: 1 }) as object, {
      tipo: "peca",
      id: 1,
      peca: "travessa",
      config: {},
    });
    expect(ehPedido(herdado)).toBe(false);
  });

  it("as outras peças não aceitam a chave segmento, nem vazia", () => {
    for (const peca of PECAS) {
      if (peca === "travessa") continue;
      expect(ehPedido({ tipo: "peca", id: 1, peca, config: {} }), peca).toBe(true);
      expect(ehPedido({ tipo: "peca", id: 1, peca, segmento: 1, config: {} }), peca).toBe(false);
      expect(
        ehPedido({ tipo: "peca", id: 1, peca, segmento: undefined, config: {} }),
        peca,
      ).toBe(false);
    }
  });
});

describe("pecaPedida", () => {
  it("monta a travessa com segmento e as outras sem", () => {
    expect(pecaPedida("travessa", 3)).toEqual({ peca: "travessa", segmento: 3 });
    expect(pecaPedida("ponteira")).toEqual({ peca: "ponteira" });
    expect(Object.hasOwn(pecaPedida("ponteira"), "segmento")).toBe(false);
  });

  it("recusa combinação errada", () => {
    expect(() => pecaPedida("travessa")).toThrow(/segmento/);
    expect(() => pecaPedida("travessa", 0)).toThrow(/segmento/);
    expect(() => pecaPedida("travessa", 2.5)).toThrow(/segmento/);
    expect(() => pecaPedida("travessa", MAX_SEGMENTOS + 1)).toThrow(/segmento/);
    expect(() => pecaPedida("ponteira", 1)).toThrow(/não tem segmento/);
    expect(() => pecaPedida("emenda_travessa", 1)).toThrow(/não tem segmento/);
  });

  it("ehSegmento", () => {
    expect(ehSegmento(1)).toBe(true);
    expect(ehSegmento(MAX_SEGMENTOS)).toBe(true);
    for (const ruim of [0, -3, 1.2, MAX_SEGMENTOS + 1, "2", null, undefined, Number.NaN]) {
      expect(ehSegmento(ruim), String(ruim)).toBe(false);
    }
  });
});

describe("ehResposta", () => {
  const boa = () => ({
    tipo: "peca",
    id: 1,
    peca: "ponteira",
    posicoes: new Float32Array(9),
    indices: new Uint32Array([0, 1, 2]),
    volume: 4046.8,
    milissegundos: 12.5,
  });

  it("aceita resposta de peça e de erro", () => {
    expect(ehResposta(boa())).toBe(true);
    expect(ehResposta({ tipo: "erro", id: 1, mensagem: "x" })).toBe(true);
    expect(ehResposta({ tipo: "erro", id: -1, mensagem: "x" })).toBe(true);
  });

  it.each([
    ["nulo", null],
    ["texto", "erro"],
    ["vazio", {}],
    ["volume em texto", { ...boa(), volume: "1" }],
    ["volume infinito", { ...boa(), volume: Number.POSITIVE_INFINITY }],
    ["id negativo", { ...boa(), id: -1 }],
    ["sem tempo", { ...boa(), milissegundos: undefined }],
    ["peça desconhecida", { ...boa(), peca: "outra" }],
    ["posições em lista comum", { ...boa(), posicoes: [0, 0, 0] }],
    ["posições em Float64Array", { ...boa(), posicoes: new Float64Array(9) }],
    ["posições fora de múltiplo de 3", { ...boa(), posicoes: new Float32Array(8) }],
    ["posições vazias", { ...boa(), posicoes: new Float32Array(0) }],
    ["índices em Uint16Array", { ...boa(), indices: new Uint16Array(3) }],
    ["índices fora de múltiplo de 3", { ...boa(), indices: new Uint32Array(4) }],
    ["índices vazios", { ...boa(), indices: new Uint32Array(0) }],
    ["erro sem mensagem", { tipo: "erro", id: 1 }],
    ["erro com id -2", { tipo: "erro", id: -2, mensagem: "x" }],
    ["erro com mensagem numérica", { tipo: "erro", id: 1, mensagem: 5 }],
  ])("recusa %s", (_nome, valor) => {
    expect(ehResposta(valor)).toBe(false);
  });

  it("travessa: a resposta leva o segmento; as outras peças não", () => {
    expect(ehResposta({ ...boa(), peca: "travessa", segmento: 2 })).toBe(true);
    expect(ehResposta({ ...boa(), peca: "travessa" })).toBe(false);
    expect(ehResposta({ ...boa(), peca: "travessa", segmento: 0 })).toBe(false);
    expect(ehResposta({ ...boa(), peca: "travessa", segmento: "2" })).toBe(false);
    expect(ehResposta({ ...boa(), segmento: 2 })).toBe(false);
    expect(ehResposta({ ...boa(), peca: "emenda_travessa" })).toBe(true);
    expect(ehResposta({ ...boa(), peca: "emenda_travessa", segmento: 1 })).toBe(false);
  });

  it("recusa malha acima do teto de vértices", () => {
    const grande = { ...boa(), posicoes: new Float32Array((MAX_VERTICES + 1) * 3) };
    expect(ehResposta(grande)).toBe(false);
  });
});
