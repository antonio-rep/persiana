import { describe, expect, it } from "vitest";
import { CONFIG_PADRAO } from "../nucleo/config-padrao";
import { textoDoProjeto } from "../nucleo/projeto";
import { MAX_CARACTERES_JSON } from "../nucleo/validacao";
import { CHAVE_DO_PROJETO, guardar, lerGuardado } from "./guarda";
import type { Armazem } from "./guarda";

/** Armazenamento falso, com contagem de gravações. */
function falso(inicial?: Record<string, string>): Armazem & {
  dados: Map<string, string>;
  gravacoes: number;
} {
  const dados = new Map(Object.entries(inicial ?? {}));
  return {
    dados,
    gravacoes: 0,
    getItem(chave) {
      return dados.get(chave) ?? null;
    },
    setItem(chave, valor) {
      this.gravacoes += 1;
      dados.set(chave, valor);
    },
  };
}

const com = (valor: string) => falso({ [CHAVE_DO_PROJETO]: valor });

describe("lerGuardado", () => {
  it("vazio quando não há a chave", () => {
    const a = falso({ "outra-aplicacao": "x" });
    expect(lerGuardado(() => a)).toEqual({ estado: "vazio" });
  });

  it("devolve a configuração guardada por `guardar`", () => {
    const a = falso();
    const outra = { ...CONFIG_PADRAO, nome: "sala", vao: { ...CONFIG_PADRAO.vao, largura: 1500 } };
    expect(guardar(() => a, outra)).toBe(true);
    expect(a.dados.get(CHAVE_DO_PROJETO)).toBe(textoDoProjeto(outra));
    expect([...a.dados.keys()]).toEqual([CHAVE_DO_PROJETO]);
    const lido = lerGuardado(() => a);
    expect(lido).toEqual({ estado: "ok", config: outra, ignorados: [] });
  });

  it.each([
    ["texto vazio", "", "json"],
    ["lixo", "não sou JSON", "json"],
    ["HTML", "<img src=x onerror=alert(1)>", "json"],
    ["lista", "[1,2]", "raiz"],
    ["versão mais nova", textoDoProjeto(CONFIG_PADRAO).replace('"esquema": 1', '"esquema": 99'), "esquema"],
    ["grande demais", " ".repeat(MAX_CARACTERES_JSON + 1), "tamanho"],
  ])("conteúdo inválido (%s) é recusado sem lançar", (_nome, valor, codigo) => {
    const a = com(valor);
    const lido = lerGuardado(() => a);
    expect(lido.estado).toBe("invalido");
    if (lido.estado === "invalido") expect(lido.erros[0]?.codigo).toBe(codigo);
  });

  it("campo adulterado fora do limite invalida o conteúdo inteiro", () => {
    const a = com(textoDoProjeto(CONFIG_PADRAO).replace('"altura": 1440', '"altura": 1e9'));
    const lido = lerGuardado(() => a);
    expect(lido.estado).toBe("invalido");
    if (lido.estado === "invalido") {
      expect(lido.erros.map((e) => e.campo)).toEqual(["vao.altura"]);
    }
  });

  it("ler não apaga nem regrava o que está guardado, válido ou não", () => {
    for (const valor of ["lixo", textoDoProjeto(CONFIG_PADRAO)]) {
      const a = com(valor);
      lerGuardado(() => a);
      expect(a.gravacoes).toBe(0);
      expect(a.dados.get(CHAVE_DO_PROJETO)).toBe(valor);
    }
  });

  it("indisponível quando o acesso ao armazenamento lança", () => {
    expect(
      lerGuardado(() => {
        throw new DOMException("bloqueado", "SecurityError");
      }),
    ).toEqual({ estado: "indisponivel" });
  });

  it("indisponível quando a leitura lança", () => {
    const a: Armazem = {
      getItem() {
        throw new Error("falha");
      },
      setItem() {},
    };
    expect(lerGuardado(() => a)).toEqual({ estado: "indisponivel" });
  });

  it("valor que não é texto (armazenamento adulterado) é inválido", () => {
    const a = { getItem: () => ({ nome: "x" }), setItem() {} } as unknown as Armazem;
    expect(lerGuardado(() => a).estado).toBe("invalido");
  });
});

describe("guardar", () => {
  it("devolve false, sem lançar, quando o armazenamento está cheio", () => {
    const a: Armazem = {
      getItem: () => null,
      setItem() {
        throw new DOMException("cheio", "QuotaExceededError");
      },
    };
    expect(guardar(() => a, CONFIG_PADRAO)).toBe(false);
  });

  it("devolve false quando o acesso ao armazenamento lança", () => {
    expect(
      guardar(() => {
        throw new DOMException("bloqueado", "SecurityError");
      }, CONFIG_PADRAO),
    ).toBe(false);
  });

  it("não grava configuração que não vira arquivo", () => {
    const a = falso();
    const ruim = { ...CONFIG_PADRAO, vao: { ...CONFIG_PADRAO.vao, largura: Number.NaN } };
    expect(guardar(() => a, ruim)).toBe(false);
    expect(a.gravacoes).toBe(0);
  });

  it("substitui o projeto anterior", () => {
    const a = com("antigo");
    expect(guardar(() => a, CONFIG_PADRAO)).toBe(true);
    expect(lerGuardado(() => a).estado).toBe("ok");
  });
});
