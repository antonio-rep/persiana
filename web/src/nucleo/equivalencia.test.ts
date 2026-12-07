import { describe, expect, it } from "vitest";
import {
  LINHA_DE_PECA,
  linhasDaLista,
  textoDoAvisoNoPython,
} from "../../teste/lista_de_referencia";
import {
  lerConfigDeReferencia,
  lerListaDeReferencia,
  lerReferenciaDeCalculo,
} from "../../teste/referencia";
import { calcular } from "./calcular";
import { validarConfig } from "./validacao";

/**
 * F1.7 (D31): o `g` da aplicação reproduz, linha por linha, o que o gerar.py
 * gravou em `saida/<nome>/lista_pecas.md` dentro do Blender.
 */

function calcularValida(config: unknown) {
  const validada = validarConfig(config);
  if (!validada.ok) throw new Error("config de referência inválida");
  const r = calcular(validada.config);
  if (!r.ok) throw new Error(`cálculo parou em ${r.erro.codigo}`);
  return r;
}

const CASOS = [
  ["config.json", "janela_exemplo"],
  ["config_janela_233x144.json", "janela_233x144"],
] as const;

describe.each(CASOS)("%s contra saida/%s/lista_pecas.md", (arquivo, janela) => {
  const r = calcularValida(lerConfigDeReferencia(arquivo));
  const texto = lerListaDeReferencia(janela);
  const doArquivo = texto.slice(0, -1).split("\n");
  const esperadas = linhasDaLista(
    r.g,
    r.avisos.map((a) => a.codigo),
  );

  it("o arquivo é do gerador, desta config", () => {
    expect(r.g.nome).toBe(janela);
    expect(texto.endsWith("\n")).toBe(true);
    expect(doArquivo[0]).toBe(`# Persiana \`${janela}\``);
  });

  it("tabela de peças: fica no lugar e no formato (números são da fase 4)", () => {
    const cabecalho = doArquivo.indexOf("|---|---|---|---|---|---|");
    const ferragens = doArquivo.indexOf("## Ferragens");
    expect(cabecalho).toBeGreaterThan(0);
    const tabela = doArquivo.slice(cabecalho + 1, ferragens - 1);
    expect(tabela.length).toBeGreaterThanOrEqual(10);
    for (const linha of tabela) expect(linha).toMatch(LINHA_DE_PECA);
    // Fora da tabela não há linha de peça.
    const fora = [...doArquivo.slice(0, cabecalho + 1), ...doArquivo.slice(ferragens - 1)];
    expect(fora.filter((linha) => LINHA_DE_PECA.test(linha))).toEqual([]);
  });

  it("todas as outras linhas saem iguais a partir do g da aplicação", () => {
    const semTabela = doArquivo.filter((linha) => !LINHA_DE_PECA.test(linha));
    const diferentes: string[] = [];
    const total = Math.max(semTabela.length, esperadas.length);
    for (let i = 0; i < total; i++) {
      const lida = semTabela[i];
      const esperada = esperadas[i];
      const igual =
        lida !== undefined &&
        esperada !== undefined &&
        (typeof esperada === "string" ? lida === esperada : esperada.test(lida));
      if (!igual) diferentes.push(`linha ${i + 1}:\n  arquivo:  ${lida}\n  esperada: ${String(esperada)}`);
    }
    expect(diferentes).toEqual([]);
    expect(semTabela.length).toBe(esperadas.length);
  });

  it("só as linhas de filamento ficam por padrão, não por texto exato", () => {
    const porPadrao = esperadas.filter((linha) => linha instanceof RegExp);
    expect(porPadrao.length).toBe(5);
    for (const padrao of porPadrao) {
      expect(String(padrao)).toMatch(/Filamento|filamento|Pecas|Perda|Total estimado/);
    }
    // O resto é texto exato: pelo menos 60 linhas com conteúdo.
    const exatas = esperadas.filter((linha) => typeof linha === "string" && linha !== "");
    expect(exatas.length).toBeGreaterThanOrEqual(60);
  });

  it("avisos do arquivo são os da aplicação, na ordem", () => {
    const inicio = doArquivo.indexOf("## Avisos");
    expect(inicio > 0).toBe(r.avisos.length > 0);
    if (inicio < 0) return;
    const fim = doArquivo.indexOf("## Pecas impressas");
    const noArquivo = doArquivo.slice(inicio + 2, fim - 1);
    expect(noArquivo).toEqual(
      r.avisos.map((a) => `- ${textoDoAvisoNoPython(a.codigo, r.g)}`),
    );
  });
});

describe("números conhecidos das listas (escritos à mão, do arquivo)", () => {
  it("janela 233x144", () => {
    const { g } = calcularValida(lerConfigDeReferencia("config_janela_233x144.json"));
    expect(g.n_lam).toBe(20);
    expect(g.est.length).toBe(5);
    expect(g.n_sup).toBe(4);
    expect(g.nt).toBe(11);
    expect(g.reguas).toBe(10);
    expect(g.caixas).toBe(1);
    expect(g.barras).toBe(1);
    expect(g.custo_forro + g.custo_perfil).toBeCloseTo(294.58, 9);
    expect(g.passo).toBeCloseTo(66.51, 2);
    expect(g.Lf).toBeCloseTo(2251, 0);
    expect(g.Hg).toBe(1438);
  });

  it("janela de exemplo", () => {
    const { g } = calcularValida(lerConfigDeReferencia("config.json"));
    expect(g.n_lam).toBe(13);
    expect(g.est.length).toBe(3);
    expect(g.n_sup).toBe(3);
    expect(g.nt).toBe(5);
    expect(g.passo).toBeCloseTo(68.64, 2);
    expect(g.Lf).toBeCloseTo(1124, 0);
    expect(g.Ltseg).toBeCloseTo(226.6, 9);
  });
});

describe("texto dos avisos: igual ao do Python em todos os casos de referência", () => {
  const referencia = lerReferenciaDeCalculo();
  const comAviso = referencia.casos.filter((c) => c.erro === null && c.avisos.length > 0);

  it("há casos bastantes", () => {
    expect(comAviso.length).toBeGreaterThanOrEqual(30);
  });

  it.each(comAviso.map((c) => [c.origem, c] as const))("%s", (_origem, caso) => {
    const r = calcularValida(caso.config);
    // O Python escreve "100.0" para um float inteiro do JSON; o JavaScript não
    // distingue de "100" (D30). Só acontece em `g.D`, no aviso de profundidade.
    const doPython = caso.avisos.map((a) => a.replace(/\((\d+)\.0 mm\)/, "($1 mm)"));
    expect(r.avisos.map((a) => textoDoAvisoNoPython(a.codigo, r.g))).toEqual(doPython);
  });
});
