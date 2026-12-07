import { describe, expect, it } from "vitest";
import { GABARITOS, MAX_SEGMENTOS, PECAS } from "../geometria/protocolo";
import type { PecaPedida } from "../geometria/protocolo";
import {
  PECAS_SEM_CONFIGURACAO,
  PECA_INICIAL,
  ROTULO_DA_PECA,
  escolhaEntre,
  pedidaComValor,
  rotuloDaPedida,
  textoDeGerando,
  valorDaPedida,
} from "./escolha-de-peca";

describe("escolha de peça", () => {
  it("toda peça do protocolo tem rótulo próprio, sem repetir", () => {
    const rotulos = PECAS.map((peca) => ROTULO_DA_PECA[peca]);
    expect(Object.keys(ROTULO_DA_PECA).sort()).toEqual([...PECAS].sort());
    expect(new Set(rotulos).size).toBe(PECAS.length);
    for (const rotulo of rotulos) expect(rotulo).toMatch(/^\p{Lu}[\p{L} ]+$/u);
  });

  it("os rótulos seguem a ordem do protocolo (a do gerar.py)", () => {
    expect(Object.keys(ROTULO_DA_PECA)).toEqual([...PECAS]);
  });

  it("a peça inicial é do protocolo e está nas opções sem configuração", () => {
    expect(PECAS).toContain(PECA_INICIAL.peca);
    expect(PECAS_SEM_CONFIGURACAO).toContainEqual(PECA_INICIAL);
  });

  it("sem configuração não se oferece travessa, emenda nem gabarito (dependem dela)", () => {
    const nomes: string[] = PECAS_SEM_CONFIGURACAO.map((p) => p.peca);
    expect(nomes).not.toContain("travessa");
    expect(nomes).not.toContain("emenda_travessa");
    for (const gabarito of GABARITOS) expect(nomes).not.toContain(gabarito);
    expect(nomes).toHaveLength(PECAS.length - 2 - GABARITOS.length);
  });

  it("o gabarito de corte tem rótulo e valor próprios", () => {
    expect(rotuloDaPedida({ peca: "gabarito_corte" })).toBe("Gabarito de corte do forro");
    expect(pedidaComValor("gabarito_corte")).toEqual({ peca: "gabarito_corte" });
    expect(textoDeGerando({ peca: "gabarito_corte" })).toBe("Gerando gabarito de corte do forro…");
  });

  it("o gabarito de passo tem rótulo e valor próprios", () => {
    expect(rotuloDaPedida({ peca: "gabarito_passo" })).toBe("Gabarito de passo dos cordões");
    expect(pedidaComValor("gabarito_passo")).toEqual({ peca: "gabarito_passo" });
    expect(pedidaComValor("gabarito_passo:1")).toBeUndefined();
    expect(textoDeGerando({ peca: "gabarito_passo" })).toBe("Gerando gabarito de passo dos cordões…");
  });

  it("batente e berço têm rótulo e valor próprios; todo gabarito tem rótulo", () => {
    expect(rotuloDaPedida({ peca: "gabarito_batente" })).toBe("Batente de ponta da tira");
    expect(rotuloDaPedida({ peca: "gabarito_berco" })).toBe("Berço do passador");
    expect(pedidaComValor("gabarito_batente")).toEqual({ peca: "gabarito_batente" });
    expect(pedidaComValor("gabarito_berco")).toEqual({ peca: "gabarito_berco" });
    expect(textoDeGerando({ peca: "gabarito_berco" })).toBe("Gerando berço do passador…");
    expect(rotuloDaPedida({ peca: "guia_furo_fundo" })).toBe("Guia de furação do fundo do perfil U");
    expect(rotuloDaPedida({ peca: "guia_furo_aba" })).toBe("Guia de furação das abas do perfil U");
    expect(pedidaComValor("guia_furo_aba")).toEqual({ peca: "guia_furo_aba" });
    expect(rotuloDaPedida({ peca: "calco_dilatacao" })).toBe("Calço da folga de dilatação");
    expect(pedidaComValor("calco_dilatacao")).toEqual({ peca: "calco_dilatacao" });
    const rotulos = GABARITOS.map((peca) => rotuloDaPedida({ peca }));
    expect(new Set(rotulos).size).toBe(GABARITOS.length);
    for (const rotulo of rotulos) expect(rotulo.length).toBeGreaterThan(5);
  });

  it("rótulo e valor da travessa levam o número do segmento", () => {
    expect(rotuloDaPedida({ peca: "travessa", segmento: 3 })).toBe("Travessa 3");
    expect(valorDaPedida({ peca: "travessa", segmento: 3 })).toBe("travessa:3");
    expect(rotuloDaPedida({ peca: "emenda_travessa" })).toBe("Emenda da travessa");
    expect(valorDaPedida({ peca: "emenda_travessa" })).toBe("emenda_travessa");
  });

  it("pedidaComValor desfaz valorDaPedida", () => {
    const todas: PecaPedida[] = [
      ...PECAS_SEM_CONFIGURACAO,
      { peca: "emenda_travessa" },
      { peca: "travessa", segmento: 1 },
      { peca: "travessa", segmento: 12 },
      { peca: "travessa", segmento: MAX_SEGMENTOS },
    ];
    for (const pedida of todas) {
      expect(pedidaComValor(valorDaPedida(pedida))).toEqual(pedida);
    }
  });

  it("pedidaComValor aceita só nomes do protocolo e travessa:N dentro do teto", () => {
    for (const ruim of [
      "",
      "Ponteira",
      "ponteira ",
      "__proto__",
      "constructor",
      "toString",
      0,
      null,
      undefined,
      {},
      ["ponteira"],
      "travessa",
      "travessa:",
      "travessa:0",
      "travessa:01",
      "travessa:-1",
      "travessa:1.5",
      "travessa:1e2",
      "travessa: 1",
      "travessa:1 ",
      "travessa:1\n",
      `travessa:${MAX_SEGMENTOS + 1}`,
      "travessa:999",
      "travessa:1000",
      "travessa_1",
      "ponteira:1",
      "emenda_travessa:1",
    ]) {
      expect(pedidaComValor(ruim), JSON.stringify(ruim)).toBeUndefined();
    }
  });

  it("texto de espera cita a peça", () => {
    expect(textoDeGerando({ peca: "ponteira" })).toBe("Gerando ponteira…");
    expect(textoDeGerando({ peca: "passador" })).toBe("Gerando passador…");
    expect(textoDeGerando({ peca: "travessa", segmento: 2 })).toBe("Gerando travessa 2…");
  });
});

describe("escolhaEntre", () => {
  const opcoes: PecaPedida[] = [
    { peca: "ponteira" },
    { peca: "travessa", segmento: 1 },
    { peca: "travessa", segmento: 2 },
    { peca: "emenda_travessa" },
  ];

  it("mantém a escolha que a configuração ainda tem", () => {
    const atual: PecaPedida = { peca: "travessa", segmento: 2 };
    expect(escolhaEntre(atual, opcoes)).toBe(atual);
    expect(escolhaEntre({ peca: "emenda_travessa" }, opcoes)).toEqual({ peca: "emenda_travessa" });
  });

  it("volta à inicial quando a peça deixou de existir", () => {
    expect(escolhaEntre({ peca: "travessa", segmento: 3 }, opcoes)).toBe(PECA_INICIAL);
    expect(escolhaEntre({ peca: "emenda_travessa" }, [{ peca: "ponteira" }])).toBe(PECA_INICIAL);
    expect(escolhaEntre({ peca: "tambor" }, opcoes)).toBe(PECA_INICIAL);
  });

  it("recusa lista sem a peça inicial", () => {
    expect(() => escolhaEntre({ peca: "tambor" }, [])).toThrow(/peça inicial/);
    expect(() => escolhaEntre({ peca: "tambor" }, [{ peca: "passador" }])).toThrow(/peça inicial/);
  });
});
