import { describe, expect, it } from "vitest";
import { PECAS } from "../geometria/protocolo";
import { PECA_INICIAL, ROTULO_DA_PECA, pecaComNome, textoDeGerando } from "./escolha-de-peca";

describe("escolha de peça", () => {
  it("toda peça do protocolo tem rótulo próprio, sem repetir", () => {
    const rotulos = PECAS.map((peca) => ROTULO_DA_PECA[peca]);
    expect(Object.keys(ROTULO_DA_PECA).sort()).toEqual([...PECAS].sort());
    expect(new Set(rotulos).size).toBe(PECAS.length);
    for (const rotulo of rotulos) expect(rotulo).toMatch(/^\p{Lu}[\p{L} ]+$/u);
  });

  it("a peça inicial é do protocolo", () => {
    expect(PECAS).toContain(PECA_INICIAL);
  });

  it("pecaComNome aceita só nomes do protocolo", () => {
    for (const peca of PECAS) expect(pecaComNome(peca)).toBe(peca);
    for (const ruim of ["", "Ponteira", "ponteira ", "__proto__", "constructor", "toString", 0, null, undefined, {}, ["ponteira"]]) {
      expect(pecaComNome(ruim), String(ruim)).toBeUndefined();
    }
  });

  it("texto de espera cita a peça", () => {
    expect(textoDeGerando("ponteira")).toBe("Gerando ponteira…");
    expect(textoDeGerando("passador")).toBe("Gerando passador…");
  });
});
