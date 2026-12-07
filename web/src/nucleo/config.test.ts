import { describe, expect, it } from "vitest";
import {
  lerConfigDeReferencia,
  lerTextoDeReferencia,
} from "../../teste/referencia";
import { LIMITES, camposComLimite } from "./config";

interface LimitePython {
  min: number;
  max: number;
  inteiro: boolean;
}

/** Lê a tabela LIMITES e a lista de campos inteiros direto do texto do gerar.py. */
function limitesDoGerarPy(): Map<string, LimitePython> {
  const fonte = lerTextoDeReferencia("gerar.py");

  const inicio = fonte.indexOf("LIMITES = {");
  const fim = fonte.indexOf("\n}", inicio);
  expect(inicio).toBeGreaterThan(-1);
  expect(fim).toBeGreaterThan(inicio);
  const bloco = fonte.slice(inicio, fim);

  const tabela = new Map<string, LimitePython>();
  const entrada = /\("(\w+)", "(\w+)"\): \(([\d.]+), ([\d.]+)\),/g;
  for (const m of bloco.matchAll(entrada)) {
    const nome = `${m[1]}.${m[2]}`;
    expect(tabela.has(nome), `campo repetido no gerar.py: ${nome}`).toBe(false);
    tabela.set(nome, { min: Number(m[3]), max: Number(m[4]), inteiro: false });
  }
  // Toda linha de dados do bloco foi entendida pela expressão acima.
  const linhasDeDados = bloco.split("\n").filter((l) => l.trim().startsWith("("));
  expect(tabela.size).toBe(linhasDeDados.length);

  // carregar_config: for secao, chave in (("vao", "cabos"), (...)): ... inteiro
  const laco = /for secao, chave in \(((?:\("\w+", "\w+"\),? ?)+)\):\s*\n\s*if not isinstance\(c\[secao\]\[chave\], int\)/.exec(fonte);
  expect(laco, "laço dos campos inteiros não encontrado no gerar.py").not.toBeNull();
  for (const m of laco![1]!.matchAll(/\("(\w+)", "(\w+)"\)/g)) {
    const campo = tabela.get(`${m[1]}.${m[2]}`);
    expect(campo, `campo inteiro fora de LIMITES: ${m[1]}.${m[2]}`).toBeDefined();
    campo!.inteiro = true;
  }
  return tabela;
}

describe("LIMITES: igual à tabela do gerar.py", () => {
  it("mesmos campos, mínimos, máximos e campos inteiros", () => {
    const python = limitesDoGerarPy();
    expect(python.size).toBeGreaterThan(50);

    const web = new Map(
      camposComLimite().map((c) => [
        `${c.secao}.${c.chave}`,
        { min: c.limite.min, max: c.limite.max, inteiro: c.limite.inteiro === true },
      ]),
    );
    expect([...web.keys()].sort()).toEqual([...python.keys()].sort());
    for (const [nome, limite] of python) {
      expect(web.get(nome), nome).toEqual(limite);
    }
  });

  it("campos inteiros são exatamente vao.cabos e lamina.reguas_por_caixa", () => {
    const inteiros = camposComLimite()
      .filter((c) => c.limite.inteiro === true)
      .map((c) => `${c.secao}.${c.chave}`);
    expect(inteiros.sort()).toEqual(["lamina.reguas_por_caixa", "vao.cabos"]);
  });
});

describe("LIMITES: coerência interna", () => {
  it("todo intervalo é finito e tem mínimo menor que máximo", () => {
    for (const { secao, chave, limite } of camposComLimite()) {
      const nome = `${secao}.${chave}`;
      expect(Number.isFinite(limite.min), nome).toBe(true);
      expect(Number.isFinite(limite.max), nome).toBe(true);
      expect(limite.min, nome).toBeLessThan(limite.max);
      expect(limite.min, nome).toBeGreaterThanOrEqual(0);
    }
  });

  it("limites de campo inteiro são inteiros", () => {
    for (const { limite } of camposComLimite()) {
      if (limite.inteiro === true) {
        expect(Number.isInteger(limite.min)).toBe(true);
        expect(Number.isInteger(limite.max)).toBe(true);
      }
    }
  });

  it("camposComLimite cobre a tabela inteira, sem repetição", () => {
    const nomes = camposComLimite().map((c) => `${c.secao}.${c.chave}`);
    expect(new Set(nomes).size).toBe(nomes.length);
    const total = Object.values(LIMITES).reduce(
      (soma, secao) => soma + Object.keys(secao).length,
      0,
    );
    expect(nomes.length).toBe(total);
  });
});

describe.each(["config.json", "config_janela_233x144.json"] as const)(
  "%s: mesma forma do tipo Config",
  (arquivo) => {
    const config = lerConfigDeReferencia(arquivo) as Record<string, unknown>;

    it("tem `nome` em texto e exatamente as seções da tabela", () => {
      expect(typeof config["nome"]).toBe("string");
      const secoes = Object.keys(config).filter((k) => k !== "nome");
      expect(secoes.sort()).toEqual(Object.keys(LIMITES).sort());
    });

    it("cada seção tem exatamente os campos da tabela", () => {
      for (const [secao, limites] of Object.entries(LIMITES)) {
        const valores = config[secao] as Record<string, unknown>;
        expect(Object.keys(valores).sort(), secao).toEqual(Object.keys(limites).sort());
      }
    });

    it("todo valor é número dentro do limite (e inteiro onde exigido)", () => {
      for (const { secao, chave, limite } of camposComLimite()) {
        const valor = (config[secao] as Record<string, unknown>)[chave];
        const nome = `${secao}.${chave}`;
        expect(typeof valor, nome).toBe("number");
        expect(valor as number, nome).toBeGreaterThanOrEqual(limite.min);
        expect(valor as number, nome).toBeLessThanOrEqual(limite.max);
        if (limite.inteiro === true) {
          expect(Number.isInteger(valor), nome).toBe(true);
        }
      }
    });
  },
);
