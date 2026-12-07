import { describe, expect, it } from "vitest";
import { ehPedido, ehResposta } from "./protocolo";

describe("ehPedido", () => {
  it("aceita pedido de prova bem formado", () => {
    expect(ehPedido({ tipo: "prova", id: 0 })).toBe(true);
    expect(ehPedido({ tipo: "prova", id: 7 })).toBe(true);
  });

  it.each([
    null,
    undefined,
    "prova",
    42,
    [],
    {},
    { tipo: "prova" },
    { tipo: "prova", id: "1" },
    { tipo: "prova", id: -1 },
    { tipo: "prova", id: 1.5 },
    { tipo: "prova", id: Number.NaN },
    { tipo: "outro", id: 1 },
  ])("recusa %j", (valor) => {
    expect(ehPedido(valor)).toBe(false);
  });
});

describe("ehResposta", () => {
  const boa = {
    tipo: "prova",
    id: 1,
    volume: 936,
    triangulos: 24,
    genero: -1,
    milissegundos: 12.5,
  };

  it("aceita resposta de prova e de erro", () => {
    expect(ehResposta(boa)).toBe(true);
    expect(ehResposta({ tipo: "erro", id: 1, mensagem: "x" })).toBe(true);
    expect(ehResposta({ tipo: "erro", id: -1, mensagem: "x" })).toBe(true);
  });

  it.each([
    null,
    "erro",
    {},
    { ...boa, volume: "936" },
    { ...boa, volume: Number.POSITIVE_INFINITY },
    { ...boa, id: -1 },
    { ...boa, milissegundos: undefined },
    { tipo: "erro", id: 1 },
    { tipo: "erro", id: -2, mensagem: "x" },
    { tipo: "erro", id: 1, mensagem: 5 },
  ])("recusa %j", (valor) => {
    expect(ehResposta(valor)).toBe(false);
  });
});
