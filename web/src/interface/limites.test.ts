import { describe, expect, it } from "vitest";
import { lerConfigDeReferencia, lerReferenciaDeCalculo } from "../../teste/referencia";
import { calcular } from "../nucleo/calcular";
import { validarConfig } from "../nucleo/validacao";
import { PUXADA_QUE_PEDE_MOITAO, limitesDoProjeto } from "./limites";
import type { CamposDosLimites } from "./limites";

function resultado(config: unknown) {
  const validada = validarConfig(config);
  if (!validada.ok) throw new Error("config de referência inválida");
  const r = calcular(validada.config);
  if (!r.ok) throw new Error(`cálculo parou em ${r.erro.codigo}`);
  return r;
}

const BASE: CamposDosLimites = {
  ncabos: 3,
  tensao: 200,
  pressao_vento: 300,
  flecha_cabo: 84.4,
  flecha_vento: 2.34,
  massa_cortina: 9.04,
  forca_puxar: 11.6,
};

describe("limitesDoProjeto", () => {
  it("janela 233x144: os quatro limites, com os números da configuração", () => {
    const g = resultado(lerConfigDeReferencia("config_janela_233x144.json")).g;
    const limites = limitesDoProjeto(g);
    expect(limites.map((l) => l.id)).toEqual(["vento", "ancoragem", "peso", "estimativa"]);
    expect(limites.map((l) => l.titulo)).toEqual([
      "Vento",
      "Ancoragem dos cabos",
      "Peso para recolher",
      "Não validado em bancada",
    ]);
    const por = (id: string) => limites.find((l) => l.id === id)!.texto;
    expect(por("vento")).toBe(
      "O cabo guia segura a lâmina, mas cede cerca de 84 mm no meio da altura com vento de 300 Pa " +
        "e lâminas fechadas. Com vento forte previsto, recolha a persiana: lâmina baixada e fechada " +
        "em temporal pode rasgar os rasgos do forro.",
    );
    expect(por("ancoragem")).toBe(
      `Cada cabo puxa a verga para baixo e o peitoril para cima com ${g.tensao} N, o tempo todo ` +
        `(${g.ncabos * g.tensao} N em ${g.ncabos} cabos). Use chumbador metálico com olhal em concreto ` +
        "ou alvenaria maciça. Bucha de plástico, reboco, bloco vazado e o perfil da esquadria não servem.",
    );
    expect(por("peso")).toMatch(
      /^A cortina inteira, 9,\d kg, sobe de uma vez: puxada de cerca de 12 kgf\. Monte o moitão 2:1 nos cordões de elevação: a puxada cai para cerca de \d kgf\.$/,
    );
  });

  it("os números são os dos avisos do cálculo, quando eles saem", () => {
    const r = resultado(lerConfigDeReferencia("config_janela_233x144.json"));
    const cabo = r.avisos.find((a) => a.codigo === "cabo_cede_com_vento");
    const puxada = r.avisos.find((a) => a.codigo === "puxada_pesada");
    expect(cabo).toBeDefined();
    expect(puxada).toBeDefined();
    expect(r.g.flecha_cabo).toBe(cabo!.valores.flecha);
    expect(r.g.forca_puxar).toBe(puxada!.valores.forca);
    expect(r.g.massa_cortina).toBe(puxada!.valores.massa);
  });

  it("um cabo só: singular", () => {
    const texto = limitesDoProjeto({ ...BASE, ncabos: 1 }).find((l) => l.id === "ancoragem")!.texto;
    expect(texto).toContain("com 200 N, o tempo todo (200 N em 1 cabo).");
  });

  it("sem cabos: some a ancoragem e o vento fala dos pinos", () => {
    const caso = lerReferenciaDeCalculo().casos.find((c) => c.origem === "dirigido: sem cabos")!;
    const g = resultado(caso.config).g;
    expect(g.ncabos).toBe(0);
    const limites = limitesDoProjeto(g);
    expect(limites.map((l) => l.id)).toEqual(["vento", "peso", "estimativa"]);
    expect(limites[0]!.texto).toMatch(
      /^Sem cabo guia, só os pinos das pontas seguram a lâmina: flecha estimada de \d+,\d mm com vento de \d+ Pa e lâminas fechadas\. Com vento forte previsto, recolha a persiana: /,
    );
  });

  it("puxada até 6 kgf: sem moitão; acima: com", () => {
    expect(PUXADA_QUE_PEDE_MOITAO).toBe(6);
    const peso = (forca: number) =>
      limitesDoProjeto({ ...BASE, forca_puxar: forca }).find((l) => l.id === "peso")!.texto;
    expect(peso(6)).toBe("A cortina inteira, 9,0 kg, sobe de uma vez: puxada de cerca de 6 kgf.");
    expect(peso(6.01)).toContain("Monte o moitão 2:1");
  });

  it("o aviso de estimativa está sempre lá, por último", () => {
    for (const ncabos of [0, 1, 3]) {
      const ultimo = limitesDoProjeto({ ...BASE, ncabos }).at(-1)!;
      expect(ultimo.id).toBe("estimativa");
      expect(ultimo.texto).toContain("não garantia");
    }
  });

  it("em todo caso completo da referência: texto sem número quebrado nem marcação", () => {
    const completos = lerReferenciaDeCalculo().casos.filter((c) => c.erro === null);
    expect(completos.length).toBeGreaterThanOrEqual(50);
    for (const caso of completos) {
      for (const limite of limitesDoProjeto(resultado(caso.config).g)) {
        expect(limite.texto, `${caso.origem}: ${limite.id}`).not.toMatch(
          /NaN|undefined|Infinity|\d\.\d|[<>&]/,
        );
      }
    }
  });
});
