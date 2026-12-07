import { describe, expect, it } from "vitest";
import { MAX_VERTICES, ehPedido, ehResposta } from "./protocolo";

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

  it("recusa malha acima do teto de vértices", () => {
    const grande = { ...boa(), posicoes: new Float32Array((MAX_VERTICES + 1) * 3) };
    expect(ehResposta(grande)).toBe(false);
  });
});
