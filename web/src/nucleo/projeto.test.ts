import { describe, expect, it } from "vitest";
import { comSecoesDaAplicacao, lerConfigDeReferencia } from "../../teste/referencia";
import { LIMITES, LIMITES_DA_APLICACAO } from "./config";
import type { Config } from "./config";
import { CONFIG_PADRAO } from "./config-padrao";
import {
  MAX_BYTES_PROJETO,
  lerProjetoDeBytes,
  recusaPorTamanho,
  tamanhoAceito,
  textoDoProjeto,
} from "./projeto";
import { validarConfig } from "./validacao";
import { VERSAO_ESQUEMA } from "./versao";

const utf8 = (texto: string): Uint8Array => new TextEncoder().encode(texto);

function configDe(arquivo: "config.json" | "config_janela_233x144.json"): Config {
  const r = validarConfig(lerConfigDeReferencia(arquivo));
  if (!r.ok) throw new Error("referência inválida");
  return r.config;
}

function codigos(bytes: Uint8Array): string[] {
  const r = lerProjetoDeBytes(bytes);
  return r.ok ? [] : r.erros.map((e) => e.codigo);
}

describe("textoDoProjeto", () => {
  it.each(["config.json", "config_janela_233x144.json"] as const)(
    "%s: mesmo conteúdo do arquivo do gerar.py, mais `esquema` e as seções só da aplicação no fim",
    (arquivo) => {
      const referencia = lerConfigDeReferencia(arquivo) as Record<string, unknown>;
      const salvo = JSON.parse(textoDoProjeto(configDe(arquivo))) as Record<string, unknown>;
      expect(salvo["esquema"]).toBe(VERSAO_ESQUEMA);
      const { esquema: _esquema, ...resto } = salvo;
      expect(resto).toEqual(comSecoesDaAplicacao(referencia));
      // Tudo que o gerar.py lê está igual ao arquivo dele.
      for (const secao of Object.keys(referencia)) {
        expect(resto[secao], secao).toEqual(referencia[secao]);
      }
      // Seções na ordem do arquivo de referência; campos na ordem de `LIMITES`
      // (a do formulário). A ordem das chaves não muda o que o gerar.py lê.
      expect(Object.keys(resto)).toEqual([
        ...Object.keys(referencia),
        ...Object.keys(LIMITES_DA_APLICACAO),
      ]);
      for (const secao of Object.keys(LIMITES) as (keyof typeof LIMITES)[]) {
        expect(Object.keys(resto[secao] as object)).toEqual(Object.keys(LIMITES[secao]));
      }
    },
  );

  it("recuo de 2 espaços, uma linha final, sem BOM nem CR", () => {
    const texto = textoDoProjeto(CONFIG_PADRAO);
    expect(texto.startsWith('{\n  "esquema": 1,\n  "nome": "janela_233x144",\n  "vao": {\n')).toBe(true);
    expect(texto.endsWith("\n}\n")).toBe(true);
    expect(texto).not.toContain("\r");
    expect(texto.charCodeAt(0)).not.toBe(0xfeff);
  });

  it("inteiros saem sem casa decimal (o gerar.py exige `int`)", () => {
    const texto = textoDoProjeto(CONFIG_PADRAO);
    expect(texto).toContain('"cabos": 3\n');
    expect(texto).toContain('"reguas_por_caixa": 10,');
  });

  it("não grava o que não é campo conhecido", () => {
    const comSobra = {
      ...CONFIG_PADRAO,
      segredo: "x",
      vao: { ...CONFIG_PADRAO.vao, extra: 1 },
    } as unknown as Config;
    const texto = textoDoProjeto(comSobra);
    expect(texto).not.toContain("segredo");
    expect(texto).not.toContain("extra");
    expect(texto).toBe(textoDoProjeto(CONFIG_PADRAO));
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, "12" as unknown as number, undefined as unknown as number])(
    "recusa valor %s em vez de gravar arquivo que não abre",
    (valor) => {
      const ruim = { ...CONFIG_PADRAO, vao: { ...CONFIG_PADRAO.vao, largura: valor } };
      expect(() => textoDoProjeto(ruim)).toThrow(/vao\.largura/);
    },
  );

  it("recusa nome que não é texto", () => {
    expect(() => textoDoProjeto({ ...CONFIG_PADRAO, nome: 3 as unknown as string })).toThrow(/nome/);
  });

  it("nome com acento e aspas sobrevive à ida e volta", () => {
    const config = { ...CONFIG_PADRAO, nome: "varanda_ação_'1'" };
    const r = lerProjetoDeBytes(utf8(textoDoProjeto(config)));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.config.nome).toBe("varanda_ação_'1'");
  });
});

describe("lerProjetoDeBytes", () => {
  it.each(["config.json", "config_janela_233x144.json"] as const)(
    "%s: salvar e abrir devolve a mesma configuração, sem ignorados",
    (arquivo) => {
      const config = configDe(arquivo);
      const r = lerProjetoDeBytes(utf8(textoDoProjeto(config)));
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.config).toEqual(config);
        expect(r.config).not.toBe(config);
        expect(r.ignorados).toEqual([]);
        // Salvar de novo dá o mesmo texto.
        expect(textoDoProjeto(r.config)).toBe(textoDoProjeto(config));
      }
    },
  );

  it("arquivo do gerar.py, sem a seção gabaritos, abre com o padrão", () => {
    const r = lerProjetoDeBytes(utf8(JSON.stringify(lerConfigDeReferencia("config.json"))));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.config.gabaritos).toEqual({ apara_forro: 15 });
      expect(r.ignorados).toEqual([]);
    }
  });

  it("a apara escolhida é salva e volta ao abrir", () => {
    const config: Config = { ...CONFIG_PADRAO, gabaritos: { apara_forro: 22.5 } };
    const texto = textoDoProjeto(config);
    expect(texto).toContain('"gabaritos": {\n    "apara_forro": 22.5\n  },\n  "motor": {\n');
    // As seções só da aplicação ficam no fim do arquivo, depois das do gerar.py.
    expect(texto.endsWith('"inclinacao_rpm": 7.5\n  }\n}\n')).toBe(true);
    const r = lerProjetoDeBytes(utf8(texto));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.config.gabaritos.apara_forro).toBe(22.5);
  });

  it("recusa gravar configuração sem a seção gabaritos ou com valor que não é número", () => {
    const { gabaritos: _gabaritos, ...semSecao } = CONFIG_PADRAO;
    expect(() => textoDoProjeto(semSecao as unknown as Config)).toThrow(/gabaritos/);
    const comNaN = { ...CONFIG_PADRAO, gabaritos: { apara_forro: Number.NaN } };
    expect(() => textoDoProjeto(comNaN)).toThrow(/gabaritos\.apara_forro/);
  });

  it("abre arquivo do gerar.py (sem `esquema`), com BOM e CRLF", () => {
    const texto = `﻿${JSON.stringify(lerConfigDeReferencia("config.json"), null, 4).replaceAll("\n", "\r\n")}`;
    const r = lerProjetoDeBytes(utf8(texto));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.config).toEqual(configDe("config.json"));
  });

  it("tamanho: aceita até o teto e recusa acima, sem olhar o conteúdo", () => {
    expect(tamanhoAceito(0)).toBe(true);
    expect(tamanhoAceito(MAX_BYTES_PROJETO)).toBe(true);
    expect(tamanhoAceito(MAX_BYTES_PROJETO + 1)).toBe(false);
    expect(tamanhoAceito(Number.NaN)).toBe(false);
    expect(tamanhoAceito(-1)).toBe(false);
    expect(tamanhoAceito(1.5)).toBe(false);
    const valido = textoDoProjeto(CONFIG_PADRAO);
    const inchado = utf8(valido + " ".repeat(MAX_BYTES_PROJETO));
    expect(codigos(inchado)).toEqual(["tamanho"]);
    expect(recusaPorTamanho().ok).toBe(false);
  });

  it("teto conta bytes, não caracteres", () => {
    // 40 000 caracteres de 3 bytes: cabe no teto de caracteres, não no de bytes.
    const texto = `{"nome":"${"あ".repeat(40_000)}"}`;
    expect(texto.length).toBeLessThan(MAX_BYTES_PROJETO);
    expect(codigos(utf8(texto))).toEqual(["tamanho"]);
  });

  it.each([
    ["byte 0xFF solto", [0x7b, 0xff, 0x7d]],
    ["sequência truncada", [0x7b, 0x22, 0xc3, 0x22, 0x7d]],
    ["UTF-16 LE com BOM", [0xff, 0xfe, 0x7b, 0x00, 0x7d, 0x00]],
    ["substituto codificado (CESU)", [0x22, 0xed, 0xa0, 0x80, 0x22]],
  ])("recusa texto que não é UTF-8: %s", (_nome, bytes) => {
    expect(codigos(Uint8Array.from(bytes))).toEqual(["codificacao"]);
  });

  it.each([
    ["vazio", ""],
    ["truncado", textoDoProjeto(CONFIG_PADRAO).slice(0, 300)],
    ["não é JSON", "<html><script>alert(1)</script></html>"],
    ["JSON com comentário", '{"nome":"a" /* x */}'],
  ])("recusa arquivo que não é JSON: %s", (_nome, texto) => {
    expect(codigos(utf8(texto))).toEqual(["json"]);
  });

  it.each([["lista", "[]"], ["número", "1"], ["texto", '"x"'], ["nulo", "null"]])(
    "recusa JSON que não é objeto: %s",
    (_nome, texto) => {
      expect(codigos(utf8(texto))).toEqual(["raiz"]);
    },
  );

  it("recusa versão mais nova do arquivo", () => {
    const texto = textoDoProjeto(CONFIG_PADRAO).replace('"esquema": 1', '"esquema": 2');
    expect(codigos(utf8(texto))).toEqual(["esquema"]);
  });

  it("recusa o arquivo inteiro quando um campo está fora do limite", () => {
    const texto = textoDoProjeto(CONFIG_PADRAO).replace('"largura": 2330', '"largura": 999999');
    const r = lerProjetoDeBytes(utf8(texto));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.erros).toHaveLength(1);
      expect(r.erros[0]).toMatchObject({ codigo: "fora_do_intervalo", campo: "vao.largura" });
    }
  });

  it("campo desconhecido é ignorado e listado; não entra na configuração", () => {
    const dados = JSON.parse(textoDoProjeto(CONFIG_PADRAO)) as Record<string, Record<string, unknown>>;
    dados["vao"]!["novidade"] = 1;
    (dados as Record<string, unknown>)["outra"] = { a: 1 };
    const r = lerProjetoDeBytes(utf8(JSON.stringify(dados)));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.ignorados.sort()).toEqual(["outra", "vao.novidade"]);
      expect(r.config).toEqual(CONFIG_PADRAO);
    }
  });

  it("`__proto__` no arquivo não polui protótipo nem entra na configuração", () => {
    const texto = textoDoProjeto(CONFIG_PADRAO).replace(
      '"nome":',
      '"__proto__": {"poluido": true}, "constructor": {"prototype": {"poluido": true}}, "nome":',
    );
    const r = lerProjetoDeBytes(utf8(texto));
    expect(r.ok).toBe(true);
    expect(({} as Record<string, unknown>)["poluido"]).toBeUndefined();
    if (r.ok) {
      expect(Object.getPrototypeOf(r.config)).toBe(Object.prototype);
      expect((r.config as unknown as Record<string, unknown>)["poluido"]).toBeUndefined();
      expect(r.config).toEqual(CONFIG_PADRAO);
    }
  });

  it("JSON muito aninhado não derruba a leitura", () => {
    const fundo = 15_000;
    const texto = `${'{"a":'.repeat(fundo)}1${"}".repeat(fundo)}`;
    expect(() => lerProjetoDeBytes(utf8(texto))).not.toThrow();
    expect(lerProjetoDeBytes(utf8(texto)).ok).toBe(false);
  });
});
