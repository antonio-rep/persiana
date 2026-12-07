import { describe, expect, it } from "vitest";
import { lerConfigDeReferencia } from "../../teste/referencia";
import { CONFIG_PADRAO } from "./config-padrao";
import { validarConfig } from "./validacao";

describe("CONFIG_PADRAO", () => {
  it("é igual a config_janela_233x144.json", () => {
    expect(CONFIG_PADRAO).toEqual(lerConfigDeReferencia("config_janela_233x144.json"));
  });

  it("passa na validação sem campo ignorado", () => {
    const r = validarConfig(CONFIG_PADRAO);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.ignorados).toEqual([]);
  });
});
