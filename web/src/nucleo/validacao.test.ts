import { describe, expect, it } from "vitest";
import {
  comSecoesDaAplicacao,
  lerConfigDeReferencia,
  lerTextoDeReferencia,
} from "../../teste/referencia";
import { LIMITES, LIMITES_DA_APLICACAO, camposComLimite, camposDaAplicacao } from "./config";
import {
  MAX_CARACTERES_JSON,
  MAX_CARACTERES_NOME,
  lerConfigDeTexto,
  validarConfig,
} from "./validacao";
import type { ErroDeConfig, ResultadoValidacao } from "./validacao";

type Solto = Record<string, Record<string, unknown>> & { nome?: unknown; esquema?: unknown };

/** Cópia nova e editável da configuração da janela real. */
function base(): Solto {
  return structuredClone(lerConfigDeReferencia("config_janela_233x144.json")) as Solto;
}

function errosDe(r: ResultadoValidacao): ErroDeConfig[] {
  expect(r.ok).toBe(false);
  return r.ok ? [] : r.erros;
}

function resumo(r: ResultadoValidacao): string[] {
  return errosDe(r).map((e) => `${e.codigo}:${e.campo}`);
}

describe("validarConfig: configurações de referência", () => {
  it.each(["config.json", "config_janela_233x144.json"] as const)(
    "%s é aceita e sai igual à entrada, mais as seções só da aplicação com os padrões",
    (arquivo) => {
      const entrada = lerConfigDeReferencia(arquivo);
      const r = validarConfig(entrada);
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.config).toEqual(comSecoesDaAplicacao(entrada));
        expect(r.ignorados).toEqual([]);
      }
    },
  );

  it("devolve objeto novo: mexer na saída não altera a entrada", () => {
    const entrada = base();
    const r = validarConfig(entrada);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.config).not.toBe(entrada);
      expect(r.config.vao).not.toBe(entrada["vao"]);
      r.config.vao.largura = 999;
      expect(entrada["vao"]!["largura"]).toBe(2330);
    }
  });

  it("saída tem protótipo comum e só as chaves de Config", () => {
    const r = validarConfig(base());
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(Object.getPrototypeOf(r.config)).toBe(Object.prototype);
      expect(Object.getPrototypeOf(r.config.vao)).toBe(Object.prototype);
      expect(Object.keys(r.config).sort()).toEqual(
        ["nome", ...Object.keys(LIMITES), ...Object.keys(LIMITES_DA_APLICACAO)].sort(),
      );
      expect(Object.getPrototypeOf(r.config.gabaritos)).toBe(Object.prototype);
    }
  });
});

describe("validarConfig: regras por campo", () => {
  it("campo ausente", () => {
    const c = base();
    delete c["vao"]!["largura"];
    expect(resumo(validarConfig(c))).toEqual(["ausente:vao.largura"]);
  });

  it("seção ausente: todos os campos dela faltam", () => {
    const c = base();
    delete (c as Record<string, unknown>)["cabo"];
    expect(resumo(validarConfig(c))).toEqual(["ausente:cabo.diametro", "ausente:cabo.tensao_n"]);
  });

  it.each([
    ["lista", [1, 2]],
    ["texto", "x"],
    ["número", 5],
    ["nulo", null],
    ["data", new Date(0)],
  ])("seção que é %s: todos os campos dela faltam", (_nome, valor) => {
    const c = base() as Record<string, unknown>;
    c["folgas"] = valor;
    expect(resumo(validarConfig(c))).toEqual(["ausente:folgas.encaixe", "ausente:folgas.pilha"]);
  });

  it.each([
    ["texto numérico", "2330"],
    ["booleano", true],
    ["nulo", null],
    ["lista", [2330]],
    ["objeto", { valor: 2330 }],
    ["NaN", Number.NaN],
    ["infinito", Number.POSITIVE_INFINITY],
  ])("%s no lugar de número", (_nome, valor) => {
    const c = base();
    c["vao"]!["largura"] = valor;
    expect(resumo(validarConfig(c))).toEqual(["nao_numero:vao.largura"]);
  });

  it("abaixo do mínimo e acima do máximo", () => {
    const c = base();
    c["vao"]!["largura"] = 199.99;
    c["vao"]!["altura"] = 4000.01;
    const erros = errosDe(validarConfig(c));
    expect(erros.map((e) => `${e.codigo}:${e.campo}`)).toEqual([
      "fora_do_intervalo:vao.largura",
      "fora_do_intervalo:vao.altura",
    ]);
    expect(erros[0]!.mensagem).toBe(
      "vao.largura = 199,99 está fora do intervalo de 200 a 6000.",
    );
  });

  it("os extremos de todos os campos são aceitos (intervalo fechado)", () => {
    for (const extremo of ["min", "max"] as const) {
      const c = base();
      for (const { secao, chave, limite } of camposComLimite()) {
        c[secao]![chave] = limite[extremo];
      }
      expect(validarConfig(c).ok, extremo).toBe(true);
    }
  });

  it("um passo fora de cada extremo é recusado, campo a campo", () => {
    for (const { secao, chave, limite } of camposComLimite()) {
      for (const valor of [limite.min - 0.001, limite.max + 0.001]) {
        const c = base();
        c[secao]![chave] = valor;
        expect(resumo(validarConfig(c)), `${secao}.${chave} = ${valor}`).toEqual([
          `fora_do_intervalo:${secao}.${chave}`,
        ]);
      }
    }
  });

  it("campo inteiro recusa fração e aceita 3.0", () => {
    const c = base();
    c["vao"]!["cabos"] = 2.5;
    c["lamina"]!["reguas_por_caixa"] = 10.5;
    expect(resumo(validarConfig(c))).toEqual([
      "nao_inteiro:vao.cabos",
      "nao_inteiro:lamina.reguas_por_caixa",
    ]);
    const d = base();
    d["vao"]!["cabos"] = 3.0;
    expect(validarConfig(d).ok).toBe(true);
  });

  it("junta todos os erros, na ordem da tabela, com `nome` por último", () => {
    const c = base();
    c["vento"]!["pressao_pa"] = -1;
    c["vao"]!["cabos"] = "3";
    c.nome = "com espaço";
    delete c["material"]!["preco_kg"];
    expect(resumo(validarConfig(c))).toEqual([
      "nao_numero:vao.cabos",
      "ausente:material.preco_kg",
      "fora_do_intervalo:vento.pressao_pa",
      "nome:nome",
    ]);
  });
});

describe("validarConfig: nome", () => {
  it.each([
    "janela_233x144",
    "sala",
    "Quarto-Oeste_2",
    "ação",
    "x".repeat(MAX_CARACTERES_NOME),
  ])("aceita %j", (nome) => {
    const c = base();
    c.nome = nome;
    expect(validarConfig(c).ok).toBe(true);
  });

  it.each([
    ["ausente", undefined],
    ["vazio", ""],
    ["número", 5],
    ["nulo", null],
    ["espaço", "minha janela"],
    ["ponto", "janela.v2"],
    ["dois pontos", ".."],
    ["barra", "a/b"],
    ["contrabarra", "a\\b"],
    ["dois-pontos", "C:x"],
    ["asterisco", "a*"],
    ["interrogação", "a?"],
    ["aspas", 'a"b'],
    ["menor", "a<b"],
    ["maior", "a>b"],
    ["barra vertical", "a|b"],
    ["quebra de linha", "a\nb"],
    ["nulo no meio", "a\u0000b"],
    ["tabulação", "a\tb"],
    ["DEL", "a\u007fb"],
    ["controle C1", "a\u0085b"],
    ["longo demais", "x".repeat(MAX_CARACTERES_NOME + 1)],
  ])("recusa nome %s", (_rotulo, nome) => {
    const c = base();
    if (nome === undefined) {
      delete c.nome;
    } else {
      c.nome = nome;
    }
    expect(resumo(validarConfig(c))).toEqual(["nome:nome"]);
  });
});

describe("validarConfig: versão do esquema", () => {
  it("ausente vale como versão 1", () => {
    expect(validarConfig(base()).ok).toBe(true);
  });

  it("versão 1 é aceita e não entra na Config", () => {
    const c = base();
    c.esquema = 1;
    const r = validarConfig(c);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(Object.hasOwn(r.config, "esquema")).toBe(false);
      expect(r.ignorados).toEqual([]);
    }
  });

  it.each([0, 2, 1.5, "1", null, -1])("recusa esquema %j", (versao) => {
    const c = base();
    c.esquema = versao;
    expect(resumo(validarConfig(c))).toEqual(["esquema:esquema"]);
  });
});

describe("validarConfig: raiz inválida", () => {
  it.each([
    ["nulo", null],
    ["indefinido", undefined],
    ["texto", "{}"],
    ["número", 1],
    ["lista", []],
    ["função", () => ({})],
    ["instância de classe", new Map()],
  ])("%s", (_nome, valor) => {
    expect(resumo(validarConfig(valor))).toEqual(["raiz:"]);
  });
});

describe("validarConfig: seções só da aplicação (D50)", () => {
  const com = (gabaritos: unknown): Solto => {
    const c = base() as Record<string, unknown>;
    c["gabaritos"] = gabaritos;
    return c as Solto;
  };

  it("todo campo tem padrão dentro do próprio intervalo", () => {
    expect(camposDaAplicacao().length).toBeGreaterThan(0);
    for (const { secao, chave, limite } of camposDaAplicacao()) {
      expect(limite.padrao, `${secao}.${chave}`).toBeGreaterThanOrEqual(limite.min);
      expect(limite.padrao, `${secao}.${chave}`).toBeLessThanOrEqual(limite.max);
      expect(limite.min).toBeLessThan(limite.max);
    }
    // Nenhuma seção da aplicação tem nome de seção do gerar.py.
    for (const secao of Object.keys(LIMITES_DA_APLICACAO)) {
      expect(Object.hasOwn(LIMITES, secao), secao).toBe(false);
    }
  });

  it("seção ausente ou vazia: vale o padrão, sem erro e sem ignorado", () => {
    for (const entrada of [base(), com({})]) {
      const r = validarConfig(entrada);
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.config.gabaritos).toEqual({ apara_forro: 15 });
        expect(r.ignorados).toEqual([]);
      }
    }
  });

  it("valor presente é usado, nos limites inclusive", () => {
    for (const valor of [3, 15, 22.5, 60]) {
      const r = validarConfig(com({ apara_forro: valor }));
      expect(r.ok, String(valor)).toBe(true);
      if (r.ok) expect(r.config.gabaritos.apara_forro).toBe(valor);
    }
  });

  it("valor presente e ruim é erro, não vira padrão em silêncio", () => {
    expect(resumo(validarConfig(com({ apara_forro: 2.9 })))).toEqual([
      "fora_do_intervalo:gabaritos.apara_forro",
    ]);
    expect(resumo(validarConfig(com({ apara_forro: 61 })))).toEqual([
      "fora_do_intervalo:gabaritos.apara_forro",
    ]);
    for (const ruim of ["15", null, Number.NaN, Number.POSITIVE_INFINITY, [15], {}, true, ""]) {
      expect(resumo(validarConfig(com({ apara_forro: ruim }))), JSON.stringify(ruim)).toEqual([
        "nao_numero:gabaritos.apara_forro",
      ]);
    }
  });

  it("seção presente que não é objeto é erro", () => {
    for (const ruim of [null, 15, "x", [], [{ apara_forro: 15 }], true]) {
      expect(resumo(validarConfig(com(ruim))), JSON.stringify(ruim)).toEqual([
        "nao_numero:gabaritos.apara_forro",
      ]);
    }
  });

  it("chave desconhecida na seção é ignorada e listada", () => {
    const r = validarConfig(com({ apara_forro: 20, outra: 1 }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.ignorados).toEqual(["gabaritos.outra"]);
      expect(r.config.gabaritos).toEqual({ apara_forro: 20 });
    }
  });

  it("valor herdado do protótipo não conta: vale o padrão", () => {
    const herdado: unknown = Object.create({ apara_forro: 40 });
    // Objeto com protótipo que não é o comum: não é objeto simples, é erro.
    expect(resumo(validarConfig(com(herdado)))).toEqual(["nao_numero:gabaritos.apara_forro"]);
    const texto = JSON.stringify(base()).replace(
      /}$/,
      ',"gabaritos":{"__proto__":{"apara_forro":40}}}',
    );
    const r = lerConfigDeTexto(texto);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.config.gabaritos.apara_forro).toBe(15);
      expect(r.ignorados).toEqual(["gabaritos.__proto__"]);
    }
  });

  it("a saída é cópia: mexer nela não altera a entrada", () => {
    const entrada = com({ apara_forro: 20 });
    const r = validarConfig(entrada);
    expect(r.ok).toBe(true);
    if (r.ok) {
      r.config.gabaritos.apara_forro = 50;
      expect((entrada["gabaritos"] as Record<string, unknown>)["apara_forro"]).toBe(20);
    }
  });
});

describe("validarConfig: entradas hostis", () => {
  it("chaves desconhecidas são ignoradas, listadas e não chegam à saída", () => {
    const c = base() as Record<string, unknown>;
    c["extra"] = { a: 1 };
    (c["vao"] as Record<string, unknown>)["largurra"] = 10;
    const r = validarConfig(c);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.ignorados.sort()).toEqual(["extra", "vao.largurra"]);
      expect(Object.hasOwn(r.config, "extra")).toBe(false);
      expect(Object.hasOwn(r.config.vao, "largurra")).toBe(false);
    }
  });

  it("`__proto__` vindo de JSON não polui protótipo nem entra na saída", () => {
    const texto = JSON.stringify(base()).replace(
      '"vao":{',
      '"__proto__":{"poluido":true},"vao":{"__proto__":{"largura":1},',
    );
    const r = lerConfigDeTexto(texto);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.ignorados.sort()).toEqual(["__proto__", "vao.__proto__"]);
      expect(r.config.vao.largura).toBe(2330);
      expect(Object.getPrototypeOf(r.config)).toBe(Object.prototype);
      expect(Object.getPrototypeOf(r.config.vao)).toBe(Object.prototype);
    }
    expect(({} as Record<string, unknown>)["poluido"]).toBeUndefined();
  });

  it("campo herdado do protótipo não conta como presente", () => {
    const c = base();
    const vao = Object.create({ largura: 2330 }) as Record<string, unknown>;
    for (const [k, v] of Object.entries(c["vao"]!)) {
      if (k !== "largura") vao[k] = v;
    }
    (c as Record<string, unknown>)["vao"] = vao;
    // Seção com protótipo próprio não é objeto simples: todos os campos faltam.
    expect(resumo(validarConfig(c)).every((e) => e.startsWith("ausente:vao."))).toBe(true);
  });

  it("getter que lança na entrada não é executado em campo desconhecido", () => {
    const c = base() as Record<string, unknown>;
    Object.defineProperty(c, "armadilha", {
      enumerable: true,
      get() {
        throw new Error("não deveria ler");
      },
    });
    const r = validarConfig(c);
    expect(r.ok).toBe(true);
  });

  it("não altera a entrada", () => {
    const c = base();
    c["vao"]!["largura"] = "x";
    const copia = structuredClone(c);
    validarConfig(c);
    expect(c).toEqual(copia);
  });
});

describe("lerConfigDeTexto", () => {
  it.each(["config.json", "config_janela_233x144.json"] as const)(
    "lê o texto de %s",
    (arquivo) => {
      const r = lerConfigDeTexto(lerTextoDeReferencia(arquivo));
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.config).toEqual(comSecoesDaAplicacao(lerConfigDeReferencia(arquivo)));
    },
  );

  it("aceita marca de ordem de bytes no início", () => {
    const r = lerConfigDeTexto("﻿" + JSON.stringify(base()));
    expect(r.ok).toBe(true);
  });

  it.each([
    ["vazio", ""],
    ["cortado", '{"nome": "x", "vao": {'],
    ["não é JSON", "nome = x"],
    ["vírgula sobrando", '{"nome": "x",}'],
    ["NaN literal (Python aceita, JSON não)", '{"nome": "x", "vao": {"largura": NaN}}'],
  ])("recusa texto %s", (_nome, texto) => {
    expect(resumo(lerConfigDeTexto(texto))).toEqual(["json:"]);
  });

  it("recusa texto acima do teto sem tentar interpretar", () => {
    const enorme = "[".repeat(MAX_CARACTERES_JSON + 1);
    expect(resumo(lerConfigDeTexto(enorme))).toEqual(["tamanho:"]);
  });

  it("JSON válido que não é objeto cai em erro de raiz", () => {
    expect(resumo(lerConfigDeTexto("[1, 2, 3]"))).toEqual(["raiz:"]);
    expect(resumo(lerConfigDeTexto("null"))).toEqual(["raiz:"]);
  });

  it("aninhamento profundo dentro do teto não derruba a leitura", () => {
    const fundo = "[".repeat(40_000) + "]".repeat(40_000);
    const r = lerConfigDeTexto(fundo);
    expect(r.ok).toBe(false);
  });
});
