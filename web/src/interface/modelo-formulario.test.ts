import { describe, expect, it } from "vitest";
import {
  LIMITES,
  LIMITES_DA_APLICACAO,
  camposComLimite,
  camposDaAplicacao,
} from "../nucleo/config";
import type { Secao } from "../nucleo/config";
import { CONFIG_PADRAO } from "../nucleo/config-padrao";
import { validarConfig } from "../nucleo/validacao";
import {
  escreverNumero,
  lerNumero,
  montarEntrada,
  secoesDoFormulario,
  textosDaConfig,
} from "./modelo-formulario";
import { ROTULOS, UNIDADES } from "./rotulos";

describe("rótulos", () => {
  it("as mesmas seções e campos de LIMITES, na mesma ordem", () => {
    expect(Object.keys(ROTULOS)).toEqual(Object.keys(LIMITES));
    for (const secao of Object.keys(LIMITES) as Secao[]) {
      expect(Object.keys(ROTULOS[secao].campos), secao).toEqual(Object.keys(LIMITES[secao]));
    }
  });

  it("título, rótulo e unidade preenchidos e sem marcação", () => {
    const textos: string[] = [];
    for (const secao of Object.keys(ROTULOS) as Secao[]) {
      textos.push(ROTULOS[secao].titulo);
      for (const r of Object.values(ROTULOS[secao].campos)) {
        textos.push(r.rotulo);
        if (r.ajuda !== undefined) textos.push(r.ajuda);
        expect(UNIDADES).toContain(r.unidade);
      }
    }
    for (const texto of textos) {
      expect(texto.trim()).toBe(texto);
      expect(texto.length).toBeGreaterThan(2);
      expect(texto).not.toMatch(/[<>&]/);
    }
  });

  it("títulos de seção não se repetem; rótulos não se repetem dentro da seção", () => {
    const titulos = (Object.keys(ROTULOS) as Secao[]).map((s) => ROTULOS[s].titulo);
    expect(new Set(titulos).size).toBe(titulos.length);
    for (const secao of Object.keys(ROTULOS) as Secao[]) {
      const rotulos = Object.values(ROTULOS[secao].campos).map((r) => r.rotulo);
      expect(new Set(rotulos).size, secao).toBe(rotulos.length);
    }
  });

  it("unidade combina com o sufixo da chave", () => {
    const porSufixo: readonly (readonly [RegExp, string])[] = [
      [/_percentual$/, "%"],
      [/_graus$/, "°"],
      [/_pa$/, "Pa"],
      [/_mpa$/, "MPa"],
      [/_n$/, "N"],
      [/_nm$/, "N·m"],
      [/_rpm$/, "rpm"],
      [/_kg_m2$/, "kg/m²"],
      [/_kg_m$/, "kg/m"],
      [/_g_cm3$/, "g/cm³"],
      [/_mm_m_c$/, "mm/(m·°C)"],
      [/_temperatura_c$/, "°C"],
      [/^preco_kg$/, "R$/kg"],
      [/^preco_(caixa|barra)$/, "R$"],
      [/^(cabos|reguas_por_caixa)$/, ""],
    ];
    for (const { campos } of secoesDoFormulario()) {
      for (const campo of campos) {
        const esperada = porSufixo.find(([padrao]) => padrao.test(campo.chave))?.[1] ?? "mm";
        expect(campo.unidade, campo.nome).toBe(esperada);
      }
    }
  });
});

describe("secoesDoFormulario()", () => {
  const secoes = secoesDoFormulario();
  const campos = secoes.flatMap((s) => s.campos);

  it("14 seções e 55 campos de LIMITES, na ordem, e depois os só da aplicação", () => {
    expect(camposComLimite().length).toBe(55);
    expect(Object.keys(LIMITES).length).toBe(14);
    expect(secoes.length).toBe(14 + Object.keys(LIMITES_DA_APLICACAO).length);
    expect(campos.map((c) => c.nome)).toEqual(
      [...camposComLimite(), ...camposDaAplicacao()].map((c) => `${c.secao}.${c.chave}`),
    );
    expect(secoes[0]!.secao).toBe("vao");
    expect(secoes.at(-2)!.secao).toBe("gabaritos");
    expect(secoes.at(-2)!.titulo).toBe("Gabaritos");
    expect(secoes.at(-2)!.campos.at(-1)!.intervalo).toBe("3 a 60 mm");
    expect(secoes.at(-1)!.secao).toBe("motor");
    expect(secoes.at(-1)!.titulo).toBe("Motorização (opcional)");
    expect(campos.at(-1)!.intervalo).toBe("1 a 60 rpm");
    expect(campos.find((c) => c.nome === "motor.elevacao_torque_nm")!.intervalo).toBe("0,2 a 50 N·m");
  });

  it("identificadores únicos e só com letras, dígitos, hífen e sublinhado", () => {
    const ids = [...secoes.map((s) => s.id), ...campos.map((c) => c.id)];
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9_-]*$/);
  });

  it("intervalo com unidade e marca de inteiro", () => {
    const por = (nome: string) => campos.find((c) => c.nome === nome)!;
    expect(por("vao.largura").intervalo).toBe("200 a 6000 mm");
    expect(por("vao.cabos").intervalo).toBe("0 a 7, inteiro");
    expect(por("folgas.encaixe").intervalo).toBe("0,05 a 0,6 mm");
    expect(por("lamina.dilatacao_mm_m_c").intervalo).toBe("0,01 a 0,15 mm/(m·°C)");
    expect(por("lamina.reguas_por_caixa").intervalo).toBe("1 a 100, inteiro");
  });

  it("o limite de cada campo é o da tabela", () => {
    const tabelas: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
      ...LIMITES,
      ...LIMITES_DA_APLICACAO,
    };
    for (const c of campos) {
      expect(c.limite, c.nome).toBe(tabelas[c.secao]?.[c.chave]);
      expect(c.limite, c.nome).toBeDefined();
    }
  });
});

describe("lerNumero() e escreverNumero()", () => {
  it("aceita vírgula ou ponto decimal e espaços nas pontas", () => {
    expect(lerNumero("2330")).toBe(2330);
    expect(lerNumero("1,2")).toBe(1.2);
    expect(lerNumero("1.2")).toBe(1.2);
    expect(lerNumero("  0,07 ")).toBe(0.07);
    expect(lerNumero("0")).toBe(0);
    expect(lerNumero("007")).toBe(7);
  });

  it.each([
    "", " ", "abc", "1,2,3", "1.234,5", "1 000", "1e3", "0x10", "-5", "+5", "1,", ",5", ".5",
    "Infinity", "NaN", "12345678", "1,1234567", "１２", "1\n2", "1;2", "<b>1</b>", "__proto__",
  ])("recusa %j", (texto) => {
    expect(lerNumero(texto)).toBeUndefined();
  });

  it("escreve com vírgula e relê o mesmo número", () => {
    expect(escreverNumero(1.2)).toBe("1,2");
    expect(escreverNumero(2330)).toBe("2330");
    expect(escreverNumero(100000)).toBe("100000");
    for (const valor of [0, 0.05, 0.07, 1.2, 54.58, 2330, 6000, 100000, 0.15]) {
      expect(lerNumero(escreverNumero(valor))).toBe(valor);
    }
    expect(() => escreverNumero(Number.NaN)).toThrow(RangeError);
  });

  it("todos os limites da tabela são escritos e relidos sem perda", () => {
    for (const { limite } of camposComLimite()) {
      expect(lerNumero(escreverNumero(limite.min))).toBe(limite.min);
      expect(lerNumero(escreverNumero(limite.max))).toBe(limite.max);
    }
  });
});

describe("textosDaConfig() e montarEntrada()", () => {
  it("ida e volta: a config padrão sai igual", () => {
    const textos = textosDaConfig(CONFIG_PADRAO);
    expect(textos.size).toBe(62);
    expect(textos.get("motor.elevacao_torque_nm")).toBe("2,02");
    expect(textos.get("gabaritos.apara_forro")).toBe("15");
    expect(textos.get("impressora.casca_mm")).toBe("1,2");
    const r = validarConfig(montarEntrada(CONFIG_PADRAO.nome, textos));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.config).toEqual(CONFIG_PADRAO);
    expect(r.ignorados).toEqual([]);
  });

  it("texto que não é número segue como texto e a validação aponta o campo", () => {
    const textos = textosDaConfig(CONFIG_PADRAO);
    textos.set("vao.largura", "dois metros");
    textos.set("vao.cabos", "");
    const entrada = montarEntrada("teste", textos);
    expect((entrada["vao"] as Record<string, unknown>)["largura"]).toBe("dois metros");
    const r = validarConfig(entrada);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erros.map((e) => [e.campo, e.codigo])).toEqual([
      ["vao.largura", "nao_numero"],
      ["vao.cabos", "nao_numero"],
    ]);
  });

  it("fora do intervalo, não inteiro e nome ruim chegam à validação", () => {
    const textos = textosDaConfig(CONFIG_PADRAO);
    textos.set("vao.altura", "5000");
    textos.set("vao.cabos", "1,5");
    const r = validarConfig(montarEntrada("com espaço", textos));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erros.map((e) => [e.campo, e.codigo]).sort()).toEqual([
      ["nome", "nome"],
      ["vao.altura", "fora_do_intervalo"],
      ["vao.cabos", "nao_inteiro"],
    ]);
  });

  it("campo sem texto fica ausente; campo desconhecido é ignorado", () => {
    const textos = textosDaConfig(CONFIG_PADRAO);
    textos.delete("vento.pressao_pa");
    textos.set("vao.inventado", "1");
    textos.set("__proto__.poluido", "1");
    const entrada = montarEntrada("teste", textos);
    expect(Object.keys(entrada["vao"] as object)).toEqual(Object.keys(LIMITES.vao));
    expect(Object.keys(entrada)).toEqual([
      "nome",
      ...Object.keys(LIMITES),
      ...Object.keys(LIMITES_DA_APLICACAO),
    ]);
    expect(({} as Record<string, unknown>)["poluido"]).toBeUndefined();
    const r = validarConfig(entrada);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erros.map((e) => [e.campo, e.codigo])).toEqual([["vento.pressao_pa", "ausente"]]);
  });

  it("não altera a config recebida", () => {
    const copia = structuredClone(CONFIG_PADRAO);
    montarEntrada(CONFIG_PADRAO.nome, textosDaConfig(CONFIG_PADRAO));
    expect(CONFIG_PADRAO).toEqual(copia);
  });
});
