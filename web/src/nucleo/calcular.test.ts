import { describe, expect, it } from "vitest";
import {
  hashDoTrechoDeCalculo,
  lerReferenciaDeCalculo,
} from "../../teste/referencia";
import type { CasoDeCalculo } from "../../teste/referencia";
import { calcular } from "./calcular";
import type { CodigoErroCalculo } from "./calculo/erros";
import { validarConfig } from "./validacao";

const referencia = lerReferenciaDeCalculo();

/**
 * Mensagem do `erro()` do Python -> código na aplicação, para as verificações
 * já portadas. Erro do Python que não está aqui pertence a uma parte ainda não
 * portada: nesses casos a aplicação deve calcular sem erro até onde já sabe.
 */
const ERROS_PORTADOS: readonly (readonly [RegExp, CodigoErroCalculo])[] = [
  [/^impressora\.comprimento_max_peca deve ser no maximo mesa - 10/, "lmax_maior_que_mesa"],
  [/^lamina\.casca_mm deve ser menor que metade/, "casca_do_forro_grossa"],
  [/^ponteira\.pino_diametro deve ser pelo menos 1 mm menor/, "pino_grosso_para_ponteira"],
];

function codigoEsperado(caso: CasoDeCalculo): CodigoErroCalculo | undefined {
  if (caso.erro === null) return undefined;
  return ERROS_PORTADOS.find(([padrao]) => padrao.test(caso.erro!))?.[1];
}

function calcularCaso(caso: CasoDeCalculo) {
  const validada = validarConfig(caso.config);
  expect(validada.ok, `${caso.origem}: config de referência deve ser válida`).toBe(true);
  if (!validada.ok) throw new Error("config inválida");
  return calcular(validada.config);
}

/** Igualdade com folga só para arredondamento de ponto flutuante. */
function conferirValor(obtido: unknown, esperado: unknown, onde: string): void {
  if (typeof esperado === "number" && typeof obtido === "number") {
    const tolerancia = 1e-12 * Math.max(1, Math.abs(esperado));
    expect(Math.abs(obtido - esperado), `${onde}: ${obtido} != ${esperado}`).toBeLessThanOrEqual(
      tolerancia,
    );
  } else {
    expect(obtido, onde).toEqual(esperado);
  }
}

describe("referência de cálculo", () => {
  it("foi gerada a partir do gerar.py atual", () => {
    // Se falhar: o gerar.py mudou. Rodar `python web/teste/gerar_referencia_calculo.py`.
    expect(referencia.sha256_trecho_gerar_py).toBe(hashDoTrechoDeCalculo());
  });

  it("tem as duas configs de referência, variações e casos dirigidos", () => {
    const origens = referencia.casos.map((c) => c.origem);
    expect(origens).toContain("config.json");
    expect(origens).toContain("config_janela_233x144.json");
    expect(origens.filter((o) => o.startsWith("variacao")).length).toBeGreaterThanOrEqual(60);
    expect(origens.filter((o) => o.startsWith("dirigido")).length).toBeGreaterThanOrEqual(8);
    expect(referencia.casos.filter((c) => c.erro === null).length).toBeGreaterThanOrEqual(20);
  });

  it("cada erro portado aparece em pelo menos um caso", () => {
    for (const [padrao, codigo] of ERROS_PORTADOS) {
      const achou = referencia.casos.some((c) => c.erro !== null && padrao.test(c.erro));
      expect(achou, `nenhum caso de referência cai em ${codigo}`).toBe(true);
    }
  });
});

describe("calcular(): igual ao gerar.py", () => {
  it.each(referencia.casos.map((c) => [c.origem, c] as const))("%s", (_origem, caso) => {
    const r = calcularCaso(caso);
    const codigo = codigoEsperado(caso);

    if (codigo !== undefined) {
      expect(r.ok, `Python parou em: ${caso.erro}`).toBe(false);
      if (!r.ok) expect(r.erro.codigo).toBe(codigo);
      return;
    }

    // Python terminou, ou parou em verificação de parte ainda não portada.
    expect(r.ok, r.ok ? "" : `aplicação parou em ${r.erro.codigo}; Python: ${caso.erro}`).toBe(true);
    if (!r.ok) return;
    for (const [chave, valor] of Object.entries(r.g)) {
      expect(Object.hasOwn(caso.g, chave), `g.${chave} não existe no Python`).toBe(true);
      conferirValor(valor, caso.g[chave], `${caso.origem}: g.${chave}`);
    }
  });
});

describe("calcular(): cobertura da porta", () => {
  it("parte 1 devolve exatamente os campos esperados", () => {
    const caso = referencia.casos.find((c) => c.origem === "config_janela_233x144.json")!;
    const r = calcularCaso(caso);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(Object.keys(r.g).sort()).toEqual(
      [
        "D", "E", "H", "W", "anel", "bolso", "c", "cabo", "casca", "cord_elev", "cord_esp",
        "dens", "desvio", "dilat", "dx_cabo", "dx_cord", "entalhe", "fech", "folga",
        "forro_casca", "forro_m2", "fw", "hb_p", "infill", "lmax", "m", "mesa", "ncabos",
        "nome", "orelha", "pass_comp", "passo_pilha", "perda", "pf", "pino", "pino_comp",
        "pp", "preco_caixa", "preco_kg", "pressao_vento", "r_cord", "rasgo_cabo",
        "rasgo_cord", "regua_comp", "regua_larg", "reguas_caixa", "t", "tensao", "tp", "wp",
        "wy", "y_cabo", "y_cord",
      ].sort(),
    );
  });

  it("valores conhecidos da janela 233x144", () => {
    const caso = referencia.casos.find((c) => c.origem === "config_janela_233x144.json")!;
    const r = calcularCaso(caso);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.g.tp).toBeCloseTo(10, 12);
    expect(r.g.hb_p).toBeCloseTo(13.2, 12);
    expect(r.g.wp).toBeCloseTo(51.1, 12);
    expect(r.g.dilat).toBeCloseTo(6.524, 12);
    expect(r.g.m).toBe(4);
  });

  it("não altera a configuração recebida", () => {
    const caso = referencia.casos[0]!;
    const validada = validarConfig(caso.config);
    if (!validada.ok) throw new Error("config inválida");
    const copia = structuredClone(validada.config);
    calcular(validada.config);
    expect(validada.config).toEqual(copia);
  });
});
