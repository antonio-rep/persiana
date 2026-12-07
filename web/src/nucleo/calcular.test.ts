import { describe, expect, it } from "vitest";
import {
  hashDoTrechoDeCalculo,
  lerReferenciaDeCalculo,
  lerTextoDeReferencia,
} from "../../teste/referencia";
import type { CasoDeCalculo } from "../../teste/referencia";
import { calcular } from "./calcular";
import { calcularAltura } from "./calculo/altura";
import { calcularBase } from "./calculo/base";
import { RENDIMENTO_ROLDANA } from "./calculo/estimativas";
import { calcularGuia } from "./calculo/guia";
import { calcularLargura } from "./calculo/largura";
import { calcularTravessa } from "./calculo/travessa";
import { ErroDeCalculo } from "./calculo/erros";
import type { CodigoAviso, CodigoErroCalculo } from "./calculo/erros";
import { validarConfig } from "./validacao";

const referencia = lerReferenciaDeCalculo();

/**
 * Mensagem do `erro()` do Python -> código na aplicação. O `calcular()` está
 * todo portado: mensagem do Python sem par aqui faz o teste falhar.
 */
const ERROS_PORTADOS: readonly (readonly [RegExp, CodigoErroCalculo])[] = [
  [/^impressora\.comprimento_max_peca deve ser no maximo mesa - 10/, "lmax_maior_que_mesa"],
  [/^lamina\.casca_mm deve ser menor que metade/, "casca_do_forro_grossa"],
  [/^ponteira\.pino_diametro deve ser pelo menos 1 mm menor/, "pino_grosso_para_ponteira"],
  // parte 2
  [/^ponteira\.pino_diametro deve ser no maximo [\d.]+ para este perfil U/, "pino_justo_no_perfil"],
  [/^ponteira\.pino_comprimento deve ser >= \d+: com a dilatacao/, "pino_curto_para_dilatacao"],
  [/^guia\.perfil_altura pequena: no calor o pino/, "pino_encosta_no_fundo"],
  [/^fixacao\.afastamento_nominal deve ser >= /, "afastamento_pequeno"],
  [/^porca de pressao alta demais/, "porca_alta_para_suporte"],
  [/^guia\.perfil_altura pequena para a lingua/, "perfil_raso_para_lingua"],
  [/^travessa\.altura deve ser >= \d+ para caber o tambor/, "travessa_baixa_para_tambor"],
  [/^travessa\.altura pequena: os cordoes de elevacao cruzariam/, "cordoes_se_cruzam"],
  [/^lamina estreita demais: os cordoes de espacamento/, "lamina_estreita_para_travessa"],
  // parte 3
  [/^vao estreito demais para este projeto/, "vao_estreito"],
  [/^a lamina inteira \(\d+ mm\) nao cabe na regua de forro/, "lamina_maior_que_regua"],
  [/^estacoes proximas demais/, "estacoes_proximas"],
  [/^vao estreito demais para as estacoes das pontas/, "vao_estreito_para_estacoes_das_pontas"],
  [/^lamina\.sobreposicao_min grande demais/, "sobreposicao_grande"],
  [/^vao baixo demais para este projeto/, "vao_baixo"],
  [/^vao baixo demais para os suportes da guia/, "vao_baixo_para_suportes"],
  [/^guia\.barra_comprimento menor que a altura da guia/, "barra_curta_para_guia"],
  [/^nao achei divisao da travessa/, "travessa_sem_divisao"],
  // parte 4
  [/^a regua de forro e menor que a lamina/, "regua_menor_que_lamina"],
];

/**
 * Verificações que nenhuma config válida alcançou: a busca do script de
 * referência (ver `erros_nao_atingidos`) não as provocou, porque uma
 * verificação anterior sempre dispara antes. Continuam portadas, para a
 * aplicação seguir o gerar.py se os limites mudarem, e são exercitadas direto
 * em "verificações que a referência não alcança".
 */
const ERROS_SEM_CASO: readonly CodigoErroCalculo[] = [
  "vao_estreito_para_estacoes_das_pontas",
  "vao_baixo_para_suportes",
];

/** Mensagem do `aviso()` do Python -> código na aplicação. */
const AVISOS_PORTADOS: readonly (readonly [RegExp, CodigoAviso])[] = [
  [/^pino com [\d.]+ mm de folga por lado no perfil U/, "pino_folgado_no_perfil"],
  // parte 4
  [/^flecha por vento estimada [\d.]+ mm por lamina fechada/, "flecha_por_vento"],
  [/^flecha por peso proprio estimada [\d.]+ mm/, "flecha_por_peso"],
  [/^passagem de ar de apenas [\d.]+ mm/, "fresta_pequena"],
  [/^com vento de \S+ Pa e laminas fechadas cada cabo cede cerca de \d+ mm/, "cabo_cede_com_vento"],
  [/^puxada estimada de \d+ kgf para recolher a cortina de [\d.]+ kg/, "puxada_pesada"],
  [/^o conjunto ocupa \d+ mm de profundidade, mais que o vao \(\S+ mm\)/, "mais_fundo_que_o_vao"],
];

/** Códigos dos avisos do Python, na ordem em que saíram. */
function avisosEsperados(caso: CasoDeCalculo): CodigoAviso[] {
  return caso.avisos.map((texto) => {
    const achado = AVISOS_PORTADOS.find(([padrao]) => padrao.test(texto));
    if (achado === undefined) throw new Error(`aviso do Python sem código: ${texto}`);
    return achado[1];
  });
}

/** Todos os números de um texto, na ordem (ponto decimal, com ou sem expoente). */
function numerosEm(texto: string): number[] {
  return (texto.match(/\d+(?:\.\d+)?(?:e[+-]\d+)?/g) ?? []).map(Number);
}

/** Primeiro número (com ponto decimal) de um texto do Python. */
function numeroEm(texto: string): number {
  const m = /\d+(?:\.\d+)?/.exec(texto);
  if (m === null) throw new Error(`sem número em: ${texto}`);
  return Number(m[0]);
}

function codigoEsperado(caso: CasoDeCalculo): CodigoErroCalculo | undefined {
  if (caso.erro === null) return undefined;
  const achado = ERROS_PORTADOS.find(([padrao]) => padrao.test(caso.erro!));
  if (achado === undefined) throw new Error(`erro do Python sem código: ${caso.erro}`);
  return achado[1];
}

function calcularCaso(caso: CasoDeCalculo) {
  const validada = validarConfig(caso.config);
  expect(validada.ok, `${caso.origem}: config de referência deve ser válida`).toBe(true);
  if (!validada.ok) throw new Error("config inválida");
  return calcular(validada.config);
}

/** Igualdade com folga só para arredondamento de ponto flutuante; listas, item a item. */
function conferirValor(obtido: unknown, esperado: unknown, onde: string): void {
  if (Array.isArray(esperado) && Array.isArray(obtido)) {
    expect(obtido.length, `${onde}: tamanho`).toBe(esperado.length);
    esperado.forEach((item, i) => conferirValor(obtido[i], item, `${onde}[${i}]`));
  } else if (typeof esperado === "number" && typeof obtido === "number") {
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

  it("cada aviso portado aparece em pelo menos um caso", () => {
    for (const [padrao, codigo] of AVISOS_PORTADOS) {
      const achou = referencia.casos.some((c) => c.avisos.some((a) => padrao.test(a)));
      expect(achou, `nenhum caso de referência emite ${codigo}`).toBe(true);
    }
  });

  it("cada erro portado aparece em pelo menos um caso", () => {
    for (const [padrao, codigo] of ERROS_PORTADOS) {
      const achou = referencia.casos.some((c) => c.erro !== null && padrao.test(c.erro));
      expect(achou, `casos de referência que caem em ${codigo}`).toBe(
        !ERROS_SEM_CASO.includes(codigo),
      );
    }
  });

  it("os erros sem caso são exatamente os que a busca do script não alcançou", () => {
    const naoAtingidos = referencia.erros_nao_atingidos;
    expect(naoAtingidos.tentativas).toBeGreaterThanOrEqual(100_000);
    const codigos = naoAtingidos.mensagens.map(
      (mensagem) => ERROS_PORTADOS.find(([padrao]) => padrao.test(mensagem))?.[1],
    );
    expect([...codigos].sort()).toEqual([...ERROS_SEM_CASO].sort());
  });
});

describe("calcular(): igual ao gerar.py", () => {
  it.each(referencia.casos.map((c) => [c.origem, c] as const))("%s", (_origem, caso) => {
    const r = calcularCaso(caso);
    const codigo = codigoEsperado(caso);

    // Avisos: mesmos códigos, na mesma ordem, inclusive os emitidos antes de um
    // erro, e com os mesmos números no texto.
    expect(r.avisos.map((a) => a.codigo)).toEqual(avisosEsperados(caso));
    r.avisos.forEach((aviso, i) => {
      expect(numerosEm(aviso.mensagem), aviso.mensagem).toEqual(numerosEm(caso.avisos[i]!));
    });

    if (codigo !== undefined) {
      expect(r.ok, `Python parou em: ${caso.erro}`).toBe(false);
      if (!r.ok) expect(r.erro.codigo).toBe(codigo);
      return;
    }

    // Python terminou: mesmos campos, mesmos valores.
    expect(r.ok, r.ok ? "" : `aplicação parou em ${r.erro.codigo}`).toBe(true);
    if (!r.ok) return;
    expect(Object.keys(r.g).sort()).toEqual(Object.keys(caso.g).sort());
    for (const [chave, valor] of Object.entries(r.g)) {
      conferirValor(valor, caso.g[chave], `${caso.origem}: g.${chave}`);
    }
  });
});

describe("calcular(): cobertura da porta", () => {
  it("os 160 campos de g do Python, nem um a mais", () => {
    const caso = referencia.casos.find((c) => c.origem === "config_janela_233x144.json")!;
    const r = calcularCaso(caso);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const portados = Object.keys(r.g);
    expect(Object.keys(caso.g).length).toBe(160);
    expect(portados.length).toBe(160);
    expect(portados.filter((k) => !Object.hasOwn(caso.g, k))).toEqual([]);
    // Últimos campos de cada parte, para o corte ficar explícito.
    expect(portados).toContain("pass_comp");
    expect(portados).toContain("afast_min");
    expect(portados).toContain("lastro_esp");
    expect(portados).toContain("est_local");
    expect(portados).toContain("custo_perfil");
    expect(portados).toContain("Ltseg");
    expect(portados).toContain("custo_forro");
    expect(portados).toContain("prof");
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
    // PU1122: canal de 21 x 9, pino de 8 com 0,5 de folga por lado.
    expect(r.g.canal).toBeCloseTo(21, 12);
    expect(r.g.canal_larg).toBeCloseTo(9, 12);
    expect(r.g.folga_pino).toBeCloseTo(0.5, 12);
    expect(r.g.folga_p).toBeCloseTo(4.762, 12);
    expect(r.g.tamb_nucleo).toBe(33);
    expect(r.g.z_eixo).toBeCloseTo(24.5, 12);
    // Parte 3: 3 cabos, uma estação por cabo e uma em cada ponta; inteiros são exatos.
    expect(r.g.est.map(([, cabo]) => cabo)).toEqual([false, true, true, true, false]);
    expect(r.g.n).toBe(caso.g["n"]);
    expect(r.g.n_lam).toBe(r.g.n + 1);
    expect(r.g.n_sup).toBe(caso.g["n_sup"]);
    expect(r.g.sup_z.length).toBe(r.g.n_sup);
    expect(r.g.barras).toBe(caso.g["barras"]);
    expect(r.g.nt).toBe(caso.g["nt"]);
    expect(Number.isInteger(r.g.nt)).toBe(true);
    expect(r.g.Ltseg * r.g.nt).toBeCloseTo(r.g.Lt, 9);
    // Parte 4: uma lâmina por comprimento de régua e duas por largura.
    expect(r.g.pedacos).toBe(1);
    expect(r.g.tiras).toBe(2);
    expect(r.g.reguas).toBe(caso.g["reguas"]);
    expect(r.g.reguas).toBe(Math.ceil(r.g.n_lam / 2));
    expect(r.g.caixas).toBe(1);
    expect(r.g.custo_forro).toBe(240);
    expect(r.g.pilha).toBeCloseTo(r.g.n_lam * 10.3, 9);
    expect(r.g.prof).toBeCloseTo(119.75, 9);
    expect(r.avisos.map((a) => a.codigo)).toEqual(["cabo_cede_com_vento", "puxada_pesada"]);
  });

  it("RENDIMENTO_ROLDANA é a constante do gerar.py", () => {
    const m = /^RENDIMENTO_ROLDANA = ([\d.]+)\s*$/m.exec(lerTextoDeReferencia("gerar.py"));
    expect(m).not.toBeNull();
    expect(RENDIMENTO_ROLDANA).toBe(Number(m![1]));
  });

  it("avisos da parte 4: presença, ausência e formato dos números", () => {
    const origem = (trecho: string) => {
      const caso = referencia.casos.find((c) => c.origem.includes(trecho));
      if (caso === undefined) throw new Error(`caso não encontrado: ${trecho}`);
      return calcularCaso(caso);
    };
    const codigos = (trecho: string) => origem(trecho).avisos.map((a) => a.codigo);
    const texto = (trecho: string, codigo: CodigoAviso) =>
      origem(trecho).avisos.find((a) => a.codigo === codigo)!.mensagem;

    // Sem cabos não há flecha de cabo; sem vento, nem aviso de cabo.
    const semCabos = origem("dirigido: sem cabos");
    expect(semCabos.ok && semCabos.g.flecha_cabo).toBe(0);
    expect(codigos("dirigido: sem vento")).toEqual(["puxada_pesada"]);
    expect(codigos("cabo bem tensionado")).not.toContain("cabo_cede_com_vento");
    expect(codigos("lamina leve sem lastro")).not.toContain("puxada_pesada");
    expect(codigos("vento forte sem cabos")).toEqual([
      "flecha_por_vento",
      "flecha_por_peso",
      "puxada_pesada",
    ]);
    expect(codigos("forro mole")[0]).toBe("flecha_por_vento");
    expect(codigos("sobreposicao no limite")).toContain("fresta_pequena");
    // Profundidade: avisa só quando o conjunto passa do vão.
    expect(codigos("vao da profundidade do conjunto")).not.toContain("mais_fundo_que_o_vao");
    expect(texto("dirigido: vao raso", "mais_fundo_que_o_vao")).toContain("120 mm");
    expect(texto("dirigido: vao raso", "mais_fundo_que_o_vao")).toContain("(100 mm)");
    expect(texto("profundidade fracionaria", "mais_fundo_que_o_vao")).toContain("(100.5 mm)");
    // Pressão no formato "g": sem zeros à direita.
    expect(texto("vento fracionario", "cabo_cede_com_vento")).toContain("vento de 250.5 Pa");
    expect(texto("config_janela_233x144.json", "cabo_cede_com_vento")).toContain("vento de 300 Pa");
  });

  it("números das mensagens batem com os do Python", () => {
    const porOrigem = (trecho: string) => {
      const caso = referencia.casos.find((c) => c.origem.includes(trecho));
      if (caso === undefined) throw new Error(`caso não encontrado: ${trecho}`);
      return { caso, r: calcularCaso(caso) };
    };
    for (const trecho of [
      "pino justo demais no perfil U",
      "pino curto para a dilatacao",
      "afastamento abaixo do minimo",
      "travessa baixa para o tambor",
      "lamina maior que a regua",
      "nao cabe por pouco",
    ]) {
      const { caso, r } = porOrigem(trecho);
      expect(r.ok, trecho).toBe(false);
      if (r.ok) continue;
      expect(numeroEm(r.erro.mensagem.replace(",", ".")), trecho).toBe(numeroEm(caso.erro!));
    }
    const { caso, r } = porOrigem("pino folgado no perfil U (aviso)");
    expect(r.avisos[0]!.codigo).toBe("pino_folgado_no_perfil");
    expect(numeroEm(r.avisos[0]!.mensagem)).toBe(numeroEm(caso.avisos[0]!));
  });

  it("limites exatos: aceita no limite, recusa um passo depois", () => {
    const origem = (trecho: string) =>
      calcularCaso(referencia.casos.find((c) => c.origem.includes(trecho))!);
    expect(origem("folga do pino no limite de 0.25").ok).toBe(true);
    expect(origem("afastamento no minimo").ok).toBe(true);
    expect(origem("travessa na altura minima do tambor").ok).toBe(true);
    expect(
      origem("folga do pino no limite de 1.0 (sem aviso)").avisos.map((a) => a.codigo),
    ).not.toContain("pino_folgado_no_perfil");
    expect(origem("cabe justa").ok).toBe(true);
    expect(origem("sobreposicao no limite").ok).toBe(true);
    expect(origem("do tamanho da guia").ok).toBe(true);
    expect(origem("regua da largura da lamina").ok).toBe(true);
    const estreita = origem("regua mais estreita que a lamina");
    expect(!estreita.ok && estreita.erro.codigo).toBe("regua_menor_que_lamina");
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

describe("verificações que a referência não alcança", () => {
  // Nenhuma config válida chega nestas duas (ver ERROS_SEM_CASO). Para provar
  // que o código portado dispara, a geometria intermediária é alterada à mão.
  function ateATravessa() {
    const caso = referencia.casos.find((c) => c.origem === "config_janela_233x144.json")!;
    const validada = validarConfig(caso.config);
    if (!validada.ok) throw new Error("config inválida");
    const c = validada.config;
    const base = calcularBase(c);
    const comGuia = { ...base, ...calcularGuia(c, base, { avisos: [] }) };
    return { c, g: { ...comGuia, ...calcularTravessa(c, comGuia) } };
  }

  function codigoDe(fn: () => unknown): CodigoErroCalculo | "sem erro" {
    try {
      fn();
    } catch (erro) {
      if (erro instanceof ErroDeCalculo) return erro.codigo;
      throw erro;
    }
    return "sem erro";
  }

  it("estações das pontas: mancal da travessa largo demais", () => {
    const { g } = ateATravessa();
    expect(codigoDe(() => calcularLargura(g))).toBe("sem erro");
    // A primeira estação fica a folga_p + 104 do início da travessa; com
    // tr_bloco = 12 sobra espaço. Um mancal de 100 mm invade a estação.
    expect(codigoDe(() => calcularLargura({ ...g, tr_bloco: 100 }))).toBe(
      "vao_estreito_para_estacoes_das_pontas",
    );
  });

  it("suportes da guia: suporte comprido demais para a altura", () => {
    const { c, g } = ateATravessa();
    expect(codigoDe(() => calcularAltura(c, g))).toBe("sem erro");
    // Dois suportes de sup_comp mais 20 mm de folga precisam caber abaixo da travessa.
    expect(codigoDe(() => calcularAltura(c, { ...g, sup_comp: 700 }))).toBe(
      "vao_baixo_para_suportes",
    );
  });
});

describe("boca do perfil U (D54)", () => {
  it("em todo caso que calcula: a boca é o fim do perfil, e lâmina, travessa e apoios saem dela", () => {
    let calculados = 0;
    for (const caso of referencia.casos) {
      const r = calcularCaso(caso);
      if (!r.ok) continue;
      calculados += 1;
      const g = r.g;
      const onde = caso.origem;
      // O perfil vai das costas (x0) até x0 + u_alt; o canal é só a parte de dentro.
      expect(g.boca, onde).toBeCloseTo(g.x0 + g.u_alt, 12);
      expect(g.boca - g.x0 - g.canal, onde).toBeCloseTo(g.u_par, 12);
      // Folgas declaradas, medidas da boca de verdade.
      expect(g.xe - g.boca, onde).toBeCloseTo(g.folga_p, 9);
      expect(g.xtr0 - g.boca, onde).toBeCloseTo(g.tr_folga_ponta, 9);
      // Simétrico: o mesmo do lado direito.
      expect(g.W - g.boca - g.xd, onde).toBeCloseTo(g.folga_p, 9);
      expect(g.W - g.boca - (g.xtr0 + g.Lt), onde).toBeCloseTo(g.tr_folga_ponta, 9);
      expect(g.xd - g.xe, onde).toBeCloseTo(g.Lp, 9);
      // A travessa não entra no perfil; só a língua, e menos que o canal.
      expect(g.xtr0, onde).toBeGreaterThan(g.boca);
      expect(g.tr_lingua - g.tr_folga_ponta, onde).toBeLessThanOrEqual(g.canal - 3);
      // No calor a ponteira ainda não encosta na boca.
      expect(g.folga_p - g.dilat / 2, onde).toBeCloseTo(1.5, 9);
    }
    expect(calculados).toBeGreaterThanOrEqual(2);
  });
});
