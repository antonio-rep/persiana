import { describe, expect, it } from "vitest";
import { lerReferenciaDeCalculo } from "../../../teste/referencia";
import { MAX_CASAS, divisaoInteira, fixo, graus, radianos } from "./python";

const referencia = lerReferenciaDeCalculo();

describe("fixo(): igual ao '%.Nf' do Python", () => {
  it("tem amostras, inclusive empates exatos", () => {
    expect(referencia.amostras_formato.length).toBeGreaterThanOrEqual(20);
    // 0.25 com 1 casa e 2250.5 com 0 casas: empates em que o toFixed erra.
    expect((0.25).toFixed(1)).toBe("0.3");
    expect((2250.5).toFixed(0)).toBe("2251");
  });

  it.each(referencia.amostras_formato)("%f com %i casas -> %s", (valor, casas, esperado) => {
    expect(fixo(valor, casas)).toBe(esperado);
  });

  it("mantém o sinal, como o Python", () => {
    expect(fixo(-0.25, 1)).toBe("-0.2");
    expect(fixo(-0.04, 1)).toBe("-0.0");
    expect(fixo(-12.5, 0)).toBe("-12");
  });

  it("valores grandes e minúsculos", () => {
    expect(fixo(1e21, 0)).toBe("1000000000000000000000");
    expect(fixo(123456789.125, 2)).toBe("123456789.12");
    expect(fixo(5e-324, 3)).toBe("0.000");
  });

  it("recusa o que não sabe formatar", () => {
    expect(() => fixo(Number.NaN, 1)).toThrow(RangeError);
    expect(() => fixo(Number.POSITIVE_INFINITY, 1)).toThrow(RangeError);
    expect(() => fixo(1, -1)).toThrow(RangeError);
    expect(() => fixo(1, 1.5)).toThrow(RangeError);
    expect(() => fixo(1, MAX_CASAS + 1)).toThrow(RangeError);
  });
});

describe("divisaoInteira(): igual ao // do Python", () => {
  it("tem amostras em que Math.floor(a / b) erra", () => {
    expect(referencia.amostras_divisao.length).toBeGreaterThanOrEqual(10);
    expect(Math.floor(7 / 0.1)).toBe(70);
  });

  it.each(referencia.amostras_divisao)("%f // %f -> %f", (a, b, esperado) => {
    expect(divisaoInteira(a, b)).toBe(esperado);
  });

  it("sinais: arredonda para menos infinito", () => {
    expect(divisaoInteira(-7, 2)).toBe(-4);
    expect(divisaoInteira(7, -2)).toBe(-4);
    expect(divisaoInteira(-7, -2)).toBe(3);
    expect(Object.is(divisaoInteira(1, -1000), -1)).toBe(true);
    expect(Object.is(divisaoInteira(0, -3), -0)).toBe(true);
    expect(Object.is(divisaoInteira(0, 3), 0)).toBe(true);
  });

  it("recusa divisão por zero e não finitos", () => {
    expect(() => divisaoInteira(1, 0)).toThrow(RangeError);
    expect(() => divisaoInteira(Number.NaN, 1)).toThrow(RangeError);
    expect(() => divisaoInteira(1, Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe("radianos() e graus()", () => {
  it("valores conhecidos", () => {
    expect(radianos(180)).toBe(Math.PI);
    expect(graus(Math.PI)).toBe(180);
    expect(graus(radianos(70))).toBeCloseTo(70, 12);
  });
});
