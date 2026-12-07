import { describe, expect, it } from "vitest";
import { JANELAS_DE_REFERENCIA } from "../../teste/comparacao";
import { lerConfigDeReferencia, lerListaDeReferencia } from "../../teste/referencia";
import { gabaritosDaConfiguracao } from "../geometria/gabaritos";
import { areaDaMalhaIndexada } from "../geometria/malha";
import { carregarManifold } from "../geometria/manifold";
import { gerarPeca } from "../geometria/pecas";
import { GABARITOS, pecaPedida } from "../geometria/protocolo";
import type { PecaPedida } from "../geometria/protocolo";
import { pecasDaConfiguracao, pedidaDaLista } from "../geometria/segmentos";
import type { PecaDaLista } from "../geometria/segmentos";
import { calcular } from "../nucleo/calcular";
import type { Geometria } from "../nucleo/calcular";
import type { CodigoAviso } from "../nucleo/calculo/erros";
import type { Config } from "../nucleo/config";
import { validarConfig } from "../nucleo/validacao";
import {
  arquivosComLista,
  linhasDasMedidas,
  massaImpressa,
  observacaoDaPeca,
  quantidadeAImprimir,
  textoDaLista,
} from "./lista";
import type { LinhaDePeca } from "./lista";
import { tamanhoNaMesa } from "./mesa";

interface Caso {
  config: Config;
  g: Geometria;
  avisos: CodigoAviso[];
}

function caso(arquivo: (typeof JANELAS_DE_REFERENCIA)[number][0]): Caso {
  const validada = validarConfig(lerConfigDeReferencia(arquivo));
  if (!validada.ok) throw new Error(`config de referência inválida: ${arquivo}`);
  const r = calcular(validada.config);
  if (!r.ok) throw new Error(r.erro.mensagem);
  return { config: validada.config, g: r.g, avisos: r.avisos.map((a) => a.codigo) };
}

/** As linhas da tabela como a página as monta: peça gerada, medida e pesada. */
async function linhasDe(c: Caso, itens: readonly PecaDaLista[]): Promise<LinhaDePeca[]> {
  const m = await carregarManifold();
  return itens.map((item) => {
    const pedida = pedidaDaLista(item);
    const p = gerarPeca(m, pedida.peca, c.g, pedida.segmento, c.config.gabaritos);
    return {
      pedida,
      quantidade: quantidadeAImprimir(pedida, item.quantidade),
      tamanho: tamanhoNaMesa(p.posicoes),
      massa: massaImpressa(c.g, p.volume, areaDaMalhaIndexada(p)),
    };
  });
}

describe("massaImpressa: a conta do gerar.py", () => {
  const g = { casca: 1.2, infill: 0.2, dens: 1.27 };

  it("casca maciça mais miolo com preenchimento", () => {
    // cubo de 20 mm: volume 8000, área 2400; casca 2880 mm³, miolo 5120 * 0,2
    expect(massaImpressa(g, 8000, 2400)).toBeCloseTo(((2880 + 1024) * 1.27) / 1000, 12);
  });

  it("peça fina é toda casca: a casca não passa do volume", () => {
    expect(massaImpressa(g, 100, 2400)).toBeCloseTo((100 * 1.27) / 1000, 12);
  });

  it("recusa volume ou área que não seja número positivo", () => {
    expect(() => massaImpressa(g, 0, 10)).toThrow("volume e área");
    expect(() => massaImpressa(g, 10, Number.NaN)).toThrow("volume e área");
  });
});

describe("areaDaMalhaIndexada", () => {
  it("tetraedro de catetos 10: três faces de 50 e uma de 50·√3", () => {
    const malha = {
      posicoes: new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 10]),
      indices: new Uint32Array([0, 2, 1, 0, 1, 3, 1, 2, 3, 0, 3, 2]),
    };
    expect(areaDaMalhaIndexada(malha)).toBeCloseTo(150 + 50 * Math.sqrt(3), 4);
  });
});

describe("quantidadeAImprimir e observacaoDaPeca", () => {
  it("o corpo de prova conta 1; as outras, a quantidade do construir", () => {
    expect(quantidadeAImprimir(pecaPedida("teste_suporte"), 0)).toBe(1);
    expect(quantidadeAImprimir(pecaPedida("ponteira"), 40)).toBe(40);
    expect(quantidadeAImprimir(pecaPedida("travessa", 2), 6)).toBe(6);
  });

  it("todo gabarito tem observação própria, sem barra vertical nem quebra de linha", () => {
    const g = caso("config_janela_233x144.json").g;
    const textos = GABARITOS.map((gabarito) => observacaoDaPeca(pecaPedida(gabarito), g));
    expect(new Set(textos).size).toBe(GABARITOS.length);
    for (const texto of textos) expect(texto).toMatch(/^[a-z0-9 ,;()]+$/i);
  });

  it("travessa que a configuração não tem: lança", () => {
    const g = caso("config_janela_233x144.json").g;
    expect(() => observacaoDaPeca(pecaPedida("travessa", 99), g)).toThrow("segmento de travessa 99");
  });
});

describe.each(JANELAS_DE_REFERENCIA)("textoDaLista contra saida/ (%s, %s)", (arquivo, janela) => {
  const c = caso(arquivo);
  const referencia = lerListaDeReferencia(janela);

  it("sem gabaritos: o mesmo texto que o gerar.py gravou, do começo ao fim", async () => {
    const texto = textoDaLista(c.g, c.avisos, await linhasDe(c, pecasDaConfiguracao(c.g)));
    const nossas = texto.split("\n");
    const delas = referencia.split("\n");
    const diferentes: string[] = [];
    for (let i = 0; i < Math.max(nossas.length, delas.length); i++) {
      if (nossas[i] !== delas[i]) {
        diferentes.push(`linha ${i + 1}:\n  gerar.py:  ${delas[i]}\n  aplicação: ${nossas[i]}`);
      }
    }
    expect(diferentes).toEqual([]);
    expect(texto).toBe(referencia);
  }, 60_000);

  it("com gabaritos: o texto do gerar.py inteiro e, depois, a seção dos gabaritos", async () => {
    const gabaritos = gabaritosDaConfiguracao(c.g, c.config.gabaritos).pecas;
    expect(gabaritos.length).toBe(GABARITOS.length);
    const texto = textoDaLista(
      c.g,
      c.avisos,
      await linhasDe(c, [...pecasDaConfiguracao(c.g), ...gabaritos]),
    );
    expect(texto.startsWith(referencia)).toBe(true);
    const resto = texto.slice(referencia.length).split("\n");
    expect(resto.slice(0, 4)).toEqual([
      "",
      "## Gabaritos (so da aplicacao web)",
      "",
      expect.stringMatching(
        /^Ajudam a cortar, colar e furar; nao ficam na persiana\. Fora do filamento e do custo acima: somam \d+\.\d\d kg de pecas\.$/,
      ),
    ]);
    expect(resto.slice(4, 7)).toEqual([
      "",
      "| Arquivo | Qtd | Tamanho na mesa (mm) | Massa unitaria (g) | Massa total (g) | Observacao |",
      "|---|---|---|---|---|---|",
    ]);
    const tabela = resto.slice(7, -1);
    expect(tabela.length).toBe(GABARITOS.length);
    tabela.forEach((linha, i) => {
      expect(linha).toMatch(
        new RegExp(
          String.raw`^\| \`gabaritos/${GABARITOS[i]!}\.stl\` \| \d+ \| \d+ x \d+ x \d+ \| \d+\.\d \| \d+ \| [^|]+ \|$`,
        ),
      );
    });
    expect(resto.at(-1)).toBe("");
  }, 60_000);
});

describe("textoDaLista: entradas ruins", () => {
  const c = caso("config_janela_233x144.json");
  const linha = (pedida: PecaPedida, quantidade = 1, massa = 5): LinhaDePeca => ({
    pedida,
    quantidade,
    tamanho: [10, 10, 10],
    massa,
  });

  it("recusa lista sem peça da persiana, quantidade e massa inválidas", () => {
    expect(() => textoDaLista(c.g, [], [])).toThrow("lista sem peças da persiana");
    expect(() => textoDaLista(c.g, [], [linha(pecaPedida("calco_dilatacao"))])).toThrow(
      "lista sem peças da persiana",
    );
    expect(() => textoDaLista(c.g, [], [linha(pecaPedida("ponteira"), 0)])).toThrow(
      "quantidade inválida na lista: ponteira",
    );
    expect(() => textoDaLista(c.g, [], [linha(pecaPedida("ponteira"), 2, Number.NaN)])).toThrow(
      "massa inválida na lista: ponteira",
    );
  });

  it("a massa dos gabaritos não entra no filamento nem no custo", () => {
    const sem = textoDaLista(c.g, [], [linha(pecaPedida("ponteira"), 40)]);
    const com = textoDaLista(c.g, [], [
      linha(pecaPedida("ponteira"), 40),
      linha(pecaPedida("calco_dilatacao"), 2, 500),
    ]);
    expect(com.startsWith(sem)).toBe(true);
    expect(com).toContain("somam 1.00 kg de pecas.");
  });
});

describe("linhasDasMedidas e arquivosComLista", () => {
  const c = caso("config_janela_233x144.json");
  const itens = pecasDaConfiguracao(c.g).slice(0, 2);
  const medidas = itens.map((item) => ({
    pedida: pedidaDaLista(item),
    tamanho: [10, 20, 30] as const,
    volume: 8000,
    area: 2400,
  }));

  it("quantidade do item, tamanho da medida e massa pela conta do gerar.py", () => {
    const linhas = linhasDasMedidas(c.g, itens, medidas);
    expect(linhas.map((l) => l.quantidade)).toEqual(itens.map((item) => item.quantidade));
    for (const l of linhas) {
      expect(l.tamanho).toEqual([10, 20, 30]);
      expect(l.massa).toBeCloseTo(massaImpressa(c.g, 8000, 2400), 12);
    }
  });

  it("recusa medidas em número diferente ou de outra peça", () => {
    expect(() => linhasDasMedidas(c.g, itens, medidas.slice(0, 1))).toThrow("tamanhos diferentes");
    expect(() => linhasDasMedidas(c.g, itens, [medidas[1]!, medidas[0]!])).toThrow(
      "medida de outra peça no lugar de ponteira",
    );
  });

  it("a lista entra por último, em UTF-8, sem mexer nos outros arquivos", () => {
    const stl = [{ nome: "stl/ponteira.stl", bytes: new Uint8Array([1, 2, 3]) }];
    const arquivos = arquivosComLista(c.g, c.avisos, itens, stl, medidas);
    expect(arquivos.length).toBe(2);
    expect(arquivos[0]).toBe(stl[0]);
    expect(arquivos[1]!.nome).toBe("lista_pecas.md");
    const texto = new TextDecoder("utf-8", { fatal: true }).decode(arquivos[1]!.bytes);
    expect(texto).toBe(textoDaLista(c.g, c.avisos, linhasDasMedidas(c.g, itens, medidas)));
    expect(texto.startsWith("# Persiana `janela_233x144`\n")).toBe(true);
  });
});
