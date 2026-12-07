import { describe, expect, it } from "vitest";
import { comSecoesDaAplicacao, lerConfigDeReferencia } from "../../teste/referencia";
import { CONFIG_PADRAO } from "./config-padrao";
import { validarConfig } from "./validacao";

describe("CONFIG_PADRAO", () => {
  it("é igual a config_janela_233x144.json, mais as seções só da aplicação com os padrões", () => {
    const referencia = lerConfigDeReferencia("config_janela_233x144.json");
    expect(CONFIG_PADRAO).toEqual(comSecoesDaAplicacao(referencia));
    const { gabaritos: _gabaritos, motor: _motor, ...doGerarPy } = CONFIG_PADRAO;
    expect(doGerarPy).toEqual(referencia);
  });

  it("passa na validação sem campo ignorado", () => {
    const r = validarConfig(CONFIG_PADRAO);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.ignorados).toEqual([]);
  });
});
