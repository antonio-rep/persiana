import { describe, expect, it } from "vitest";
import { VERSAO_ESQUEMA, esquemaSuportado } from "./versao";

describe("esquemaSuportado", () => {
  it("aceita a versão atual", () => {
    expect(esquemaSuportado(VERSAO_ESQUEMA)).toBe(true);
  });

  it("recusa versão futura, zero, fração e valores que não são número", () => {
    for (const valor of [VERSAO_ESQUEMA + 1, 0, 1.5, "1", null, undefined, Number.NaN]) {
      expect(esquemaSuportado(valor)).toBe(false);
    }
  });
});
