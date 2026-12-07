import { describe, expect, it } from "vitest";
import {
  lerConfigDeReferencia,
  lerReferenciaDeCalculo,
  lerReferenciaDePecas,
} from "../../teste/referencia";
import { GABARITOS } from "../geometria/protocolo";
import { calcular } from "../nucleo/calcular";
import type { Estacao } from "../nucleo/calculo/largura";
import { CONFIG_PADRAO } from "../nucleo/config-padrao";
import { validarConfig } from "../nucleo/validacao";
import {
  CAMPOS_DA_ORELHA_SEM_ESPACO,
  CAMPOS_DA_GUIA_DAS_ABAS,
  CAMPOS_DA_GUIA_DO_FUNDO,
  CAMPOS_DOS_RASGOS_SEM_ESPACO,
  CAMPOS_DO_BATENTE,
  CAMPOS_DO_BERCO,
  CAMPOS_DO_CALCO,
  CAMPOS_DO_GABARITO_DE_CORTE,
  CAMPOS_DO_GABARITO_DE_PASSO,
  avisosDosGabaritos,
  CAMPOS_DO_AVISO,
  CAMPOS_DO_ERRO,
  TEXTO_DOS_RASGOS_SEM_ESPACO,
  contagemDeErros,
  diagnosticar,
  errosPorSecao,
  nomeLegivel,
  recusaDePeca,
  textoDaOrelhaSemEspaco,
  furosDoFundoDoPerfil,
  lembreteDaPeca,
  posicoesDosPassadores,
  textoDasNervuras,
  textoDaGuiaDasAbas,
  textoDaGuiaDoFundo,
  textoDoBatente,
  textoDoCalco,
  textoDoBerco,
  textoDoPente,
  textoDoGabaritoRecusado,
} from "./diagnostico";
import { montarEntrada, secoesDoFormulario, textosDaConfig } from "./modelo-formulario";

const nomesDosCampos = new Set(secoesDoFormulario().flatMap((s) => s.campos.map((c) => c.nome)));

function entradaCom(trocas: Record<string, string>, nome = "teste"): Record<string, unknown> {
  const textos = textosDaConfig(CONFIG_PADRAO);
  for (const [campo, texto] of Object.entries(trocas)) textos.set(campo, texto);
  return montarEntrada(nome, textos);
}

describe("mapas código -> campos", () => {
  it("só apontam para campos que existem no formulário, sem repetir", () => {
    for (const [codigo, lista] of [
      ...Object.entries(CAMPOS_DO_ERRO),
      ...Object.entries(CAMPOS_DO_AVISO),
    ]) {
      expect(new Set(lista).size, codigo).toBe(lista.length);
      for (const campo of lista) expect(nomesDosCampos.has(campo), `${codigo}: ${campo}`).toBe(true);
    }
  });

  it("todo erro de cálculo aponta pelo menos um campo", () => {
    for (const [codigo, lista] of Object.entries(CAMPOS_DO_ERRO)) {
      expect(lista.length, codigo).toBeGreaterThan(0);
    }
  });

  it("casos dirigidos com erro: algum campo trocado está entre os envolvidos", () => {
    const base = lerConfigDeReferencia("config_janela_233x144.json") as Record<
      string,
      Record<string, unknown>
    >;
    const dirigidos = lerReferenciaDeCalculo().casos.filter(
      (c) => c.origem.startsWith("dirigido") && c.erro !== null,
    );
    expect(dirigidos.length).toBeGreaterThanOrEqual(20);
    for (const caso of dirigidos) {
      const config = caso.config as Record<string, Record<string, unknown>>;
      const trocados: string[] = [];
      for (const nome of nomesDosCampos) {
        const [secao, chave] = nome.split(".") as [string, string];
        // Seção só da aplicação não está nos arquivos do gerar.py.
        if (config[secao]?.[chave] !== base[secao]?.[chave]) trocados.push(nome);
      }
      const validada = validarConfig(caso.config);
      if (!validada.ok) throw new Error("config inválida");
      const r = calcular(validada.config);
      expect(r.ok, caso.origem).toBe(false);
      if (r.ok) continue;
      const envolvidos = CAMPOS_DO_ERRO[r.erro.codigo];
      expect(
        trocados.some((campo) => envolvidos.includes(campo)),
        `${caso.origem}: ${r.erro.codigo} aponta ${envolvidos.join(", ")}; trocados: ${trocados.join(", ")}`,
      ).toBe(true);
    }
  });
});

describe("diagnosticar()", () => {
  it("config padrão: sem erro, com os dois avisos e a geometria", () => {
    const d = diagnosticar(entradaCom({}, CONFIG_PADRAO.nome));
    expect(d.config).toEqual(CONFIG_PADRAO);
    expect(d.g?.n_lam).toBe(20);
    expect(d.porCampo.size).toBe(0);
    expect(d.envolvidos.size).toBe(0);
    expect(d.problemas.map((p) => p.tipo)).toEqual(["aviso", "aviso"]);
    expect(d.problemas[0]!.texto).toContain("cada cabo cede");
    expect(d.problemas[0]!.campos).toEqual(["cabo.tensao_n", "vento.pressao_pa"]);
    expect(d.problemas[1]!.campos).toEqual([]);
  });

  it("erros de validação: texto curto por campo, sem nome técnico", () => {
    const d = diagnosticar(
      entradaCom({
        "vao.largura": "abc",
        "vao.altura": "5000",
        "vao.cabos": "1,5",
        "vao.profundidade": "  ",
        "lamina.reguas_por_caixa": "dez",
      }),
    );
    expect(d.config).toBeUndefined();
    expect(d.g).toBeUndefined();
    expect(Object.fromEntries(d.porCampo)).toEqual({
      "vao.largura": "Digite um número, por exemplo 12,5.",
      "vao.altura": "Fora do intervalo: 300 a 4000 mm.",
      "vao.profundidade": "Preencha este campo.",
      "vao.cabos": "Digite um número inteiro.",
      "lamina.reguas_por_caixa": "Digite um número inteiro.",
    });
    expect(d.problemas.length).toBe(5);
    for (const p of d.problemas) {
      expect(p.tipo).toBe("erro");
      expect(p.campos.length).toBe(1);
      expect(p.texto).not.toMatch(/[a-z]+\.[a-z_]+/);
    }
    expect(d.problemas.find((p) => p.campos[0] === "vao.largura")!.texto).toBe(
      "Largura (Vão da janela): Digite um número, por exemplo 12,5.",
    );
  });

  it("nome inválido", () => {
    const d = diagnosticar(entradaCom({}, "com espaço"));
    expect(d.porCampo.get("nome")).toContain("sem espaços");
    expect(d.problemas).toEqual([
      { tipo: "erro", texto: `Nome do projeto: ${d.porCampo.get("nome")}`, campos: ["nome"] },
    ]);
  });

  it("texto do usuário não entra em nenhuma mensagem", () => {
    const hostil = '<img src=x onerror="alert(1)">';
    const d = diagnosticar(entradaCom({ "vao.largura": hostil, "vao.altura": hostil }, hostil));
    expect(d.problemas.length).toBe(3);
    const tudo = [...d.problemas.map((p) => p.texto), ...d.porCampo.values()].join("\n");
    expect(tudo).not.toContain("img");
    expect(tudo).not.toContain("alert");
  });

  it("erro de cálculo: mensagem do núcleo, campos envolvidos, sem erro por campo", () => {
    const d = diagnosticar(entradaCom({ "ponteira.pino_diametro": "9,5" }));
    expect(d.config).toBeDefined();
    expect(d.g).toBeUndefined();
    expect(d.porCampo.size).toBe(0);
    expect([...d.envolvidos]).toEqual(CAMPOS_DO_ERRO.pino_grosso_para_ponteira);
    expect(d.problemas[0]!.tipo).toBe("erro");
    expect(d.problemas[0]!.texto).toContain("O diâmetro do pino deve ser pelo menos 1 mm menor");
    expect(d.problemas[0]!.campos).toEqual(CAMPOS_DO_ERRO.pino_grosso_para_ponteira);
  });

  it("aviso emitido antes do erro de cálculo continua na lista, depois do erro", () => {
    // Perfil largo: pino folgado (aviso); vão de 200: estreito (erro).
    const d = diagnosticar(entradaCom({ "guia.perfil_largura": "13", "vao.largura": "200" }));
    expect(d.problemas.map((p) => p.tipo)).toEqual(["erro", "aviso"]);
    expect(d.problemas[1]!.campos).toEqual(["ponteira.pino_diametro"]);
  });

  it("nenhum texto de problema cita nome técnico de campo nem usa ponto decimal", () => {
    for (const trocas of [
      {},
      { "ponteira.pino_diametro": "9,5" },
      { "guia.perfil_largura": "13", "vao.largura": "200" },
      { "vao.cabos": "0", "vento.pressao_pa": "250,5" },
      { "vao.profundidade": "100,5" },
      { "vao.largura": "x", "vao.altura": "9999" },
    ]) {
      const d = diagnosticar(entradaCom(trocas));
      expect(d.problemas.length).toBeGreaterThan(0);
      for (const p of d.problemas) {
        expect(p.texto, p.texto).not.toMatch(/[a-z_]+\.[a-z_]+/);
        expect(p.texto, p.texto).not.toMatch(/\d\.\d/);
      }
    }
  });

  it("entrada que nem é objeto vira problema geral, sem lançar", () => {
    for (const entrada of [null, undefined, 3, "x", [], () => 1]) {
      const d = diagnosticar(entrada);
      expect(d.config).toBeUndefined();
      expect(d.problemas.length).toBe(1);
      expect(d.problemas[0]!.campos).toEqual([]);
    }
  });

  it("sem campo algum: um problema por campo, todos 'Preencha'", () => {
    const d = diagnosticar(montarEntrada("teste", new Map()));
    expect(d.porCampo.size).toBe(55);
    expect(new Set(d.porCampo.values())).toEqual(new Set(["Preencha este campo."]));
  });
});

describe("apoio à interface", () => {
  it("nomeLegivel", () => {
    expect(nomeLegivel("vao.largura")).toBe("Largura (Vão da janela)");
    expect(nomeLegivel("nome")).toBe("Nome do projeto");
    expect(() => nomeLegivel("vao.inventado")).toThrow();
  });

  it("contagemDeErros", () => {
    expect(contagemDeErros(0)).toBe("");
    expect(contagemDeErros(1)).toBe("1 erro");
    expect(contagemDeErros(3)).toBe("3 erros");
  });

  it("errosPorSecao conta validação e envolvidos; nome não pertence a seção", () => {
    const validacao = diagnosticar(
      entradaCom({ "vao.largura": "x", "vao.altura": "x", "cabo.diametro": "" }, "nome ruim"),
    );
    expect(Object.fromEntries(errosPorSecao(validacao))).toEqual({ vao: 2, cabo: 1 });
    const calculo = diagnosticar(entradaCom({ "ponteira.pino_diametro": "9,5" }));
    expect(Object.fromEntries(errosPorSecao(calculo))).toEqual({ ponteira: 2, lamina: 1 });
    expect(errosPorSecao(diagnosticar(entradaCom({}))).size).toBe(0);
  });
});

describe("recusa dos rasgos do passador (D45)", () => {
  const referencia = lerReferenciaDePecas();

  it("aponta só campos que existem no formulário, sem repetir", () => {
    expect(new Set(CAMPOS_DOS_RASGOS_SEM_ESPACO).size).toBe(CAMPOS_DOS_RASGOS_SEM_ESPACO.length);
    for (const campo of CAMPOS_DOS_RASGOS_SEM_ESPACO) {
      expect(nomesDosCampos.has(campo), campo).toBe(true);
    }
  });

  it.each(referencia.recusas.map((r) => [r.nome, r] as const))(
    "%s: o cálculo passa, mas o diagnóstico acusa erro e não entrega g",
    (_nome, recusa) => {
      const validada = validarConfig(recusa.config);
      if (!validada.ok) throw new Error("config da recusa inválida");
      expect(calcular(validada.config).ok).toBe(true);

      const d = diagnosticar(recusa.config);
      expect(d.config).toEqual(validada.config);
      expect(d.g).toBeUndefined();
      expect(d.problemas[0]).toEqual({
        tipo: "erro",
        texto: TEXTO_DOS_RASGOS_SEM_ESPACO,
        campos: CAMPOS_DOS_RASGOS_SEM_ESPACO,
      });
      expect(d.problemas.filter((p) => p.tipo === "erro")).toHaveLength(1);
      expect([...d.envolvidos].sort()).toEqual([...CAMPOS_DOS_RASGOS_SEM_ESPACO].sort());
      expect(d.porCampo.size).toBe(0);
      // Os avisos do cálculo continuam na lista, depois do erro.
      const avisos = calcular(validada.config).avisos.length;
      expect(d.problemas).toHaveLength(1 + avisos);
    },
  );

  it.each(referencia.variacoes.map((v) => [v.nome, v] as const))(
    "%s: configuração que o gerar.py gera inteira não é acusada",
    (_nome, variacao) => {
      const d = diagnosticar(variacao.config);
      expect(d.g).toBeDefined();
      expect(d.problemas.every((p) => p.tipo === "aviso")).toBe(true);
    },
  );

  it("o texto diz o que fazer e cita os dois rasgos", () => {
    expect(TEXTO_DOS_RASGOS_SEM_ESPACO).toMatch(/cordão de elevação/);
    expect(TEXTO_DOS_RASGOS_SEM_ESPACO).toMatch(/cabo guia/);
    expect(TEXTO_DOS_RASGOS_SEM_ESPACO).toMatch(/aumente a largura/);
  });
});

describe("recusa da orelha da travessa (D48)", () => {
  const r = calcular(CONFIG_PADRAO);
  if (!r.ok) throw new Error("config padrão não calcula");
  const g = r.g;

  it("aponta só campos que existem no formulário, sem repetir", () => {
    expect(new Set(CAMPOS_DA_ORELHA_SEM_ESPACO).size).toBe(CAMPOS_DA_ORELHA_SEM_ESPACO.length);
    for (const campo of CAMPOS_DA_ORELHA_SEM_ESPACO) {
      expect(nomesDosCampos.has(campo), campo).toBe(true);
    }
  });

  it("configuração padrão: nenhuma recusa de peça", () => {
    expect(recusaDePeca(g)).toBeUndefined();
  });

  it("segmento sem lugar para a orelha vira recusa, com o nome do arquivo", () => {
    // Geometria forçada (o cálculo não chega nela): segmentos de 60 mm com
    // uma estação no meio do segundo; a ponta esquerda ainda tem um candidato (44 mm).
    const apertado = { ...g, nt: 3, Ltseg: 60, est_local: [[90, true]] as Estacao[] };
    expect(recusaDePeca(apertado)).toEqual({
      texto: textoDaOrelhaSemEspaco("travessa_2"),
      campos: CAMPOS_DA_ORELHA_SEM_ESPACO,
    });
    expect(textoDaOrelhaSemEspaco("travessa_2")).toMatch(/travessa_2.*orelha de fixação.*comprimento máximo/);
  });

  it("a recusa dos rasgos vem antes da recusa da orelha, como no construir(g)", () => {
    const apertado = { ...g, nt: 3, Ltseg: 60, est_local: [[90, true]] as Estacao[], c: 30 };
    expect(recusaDePeca(apertado)?.texto).toBe(TEXTO_DOS_RASGOS_SEM_ESPACO);
  });
});

describe("gabarito de passo dos cordões (D51)", () => {
  it("aponta só campos que existem no formulário, sem repetir", () => {
    expect(new Set(CAMPOS_DO_GABARITO_DE_PASSO).size).toBe(CAMPOS_DO_GABARITO_DE_PASSO.length);
    for (const campo of CAMPOS_DO_GABARITO_DE_PASSO) expect(nomesDosCampos.has(campo), campo).toBe(true);
    expect(CAMPOS_DO_GABARITO_DE_PASSO).toContain("impressora.comprimento_max_peca");
  });

  it("pente que não dá para fazer vira aviso (geometria forçada: a varredura não chega lá)", () => {
    const d = diagnosticar(entradaCom({}));
    if (d.g === undefined) throw new Error("configuração padrão não calculou");
    // Passo de 95 mm com peça máxima de 100 mm: não cabem dois assentos. Os
    // outros gabaritos também não cabem em 100 mm: um aviso para cada.
    const avisos = avisosDosGabaritos({ ...d.g, passo: 95, lmax: 100 }, { apara_forro: 15 });
    expect(avisos.length).toBeGreaterThan(1);
    expect(avisos.every((a) => a.tipo === "aviso")).toBe(true);
    const doPente = avisos.filter((a) => /passo dos cordões/.test(a.texto));
    expect(doPente).toHaveLength(1);
    expect(doPente[0]!.texto).toMatch(/^O gabarito de passo dos cordões não será gerado: .*dois assentos.*\.$/);
    expect(doPente[0]!.campos).toBe(CAMPOS_DO_GABARITO_DE_PASSO);
    // Só o pente recusado: lâminas juntas demais.
    const juntas = avisosDosGabaritos({ ...d.g, passo: 12 }, { apara_forro: 15 });
    expect(juntas).toEqual([
      {
        tipo: "aviso",
        texto:
          "O gabarito de passo dos cordões não será gerado: as lâminas ficam juntas demais para o dente do gabarito de passo.",
        campos: CAMPOS_DO_GABARITO_DE_PASSO,
      },
    ]);
  });

  it("lembrete do pente: quantidade, onde encaixar e a medida de conferência", () => {
    expect(textoDoPente({ n: 19, passo: 66.50788393199063 })).toBe(
      "Imprima 2, um para cada borda da lâmina. Encaixe no anel do passador ao lado da fenda do " +
        "cordão, sem cobri-la; a cada reposição, o primeiro assento vai na última lâmina já colada. " +
        "Confira com trena: da primeira à última lâmina são 1264 mm (19 passos de 66,5 mm).",
    );
    expect(textoDoPente({ n: 4, passo: 100 })).toMatch(/são 400 mm \(4 passos de 100 mm\)/);
  });

  it("lembreteDaPeca: cada gabarito tem o seu, as peças do gerar.py não têm", () => {
    const d = diagnosticar(entradaCom({}));
    if (d.g === undefined) throw new Error("configuração padrão não calculou");
    expect(lembreteDaPeca("gabarito_passo", CONFIG_PADRAO, d.g)).toBe(textoDoPente(d.g));
    expect(lembreteDaPeca("gabarito_corte", CONFIG_PADRAO, d.g)).toBe(
      textoDasNervuras(CONFIG_PADRAO.gabaritos.apara_forro, CONFIG_PADRAO.lamina.largura),
    );
    for (const peca of ["ponteira", "travessa", "tambor", "teste_suporte"] as const) {
      expect(lembreteDaPeca(peca, CONFIG_PADRAO, d.g)).toBe("");
    }
  });
});

describe("gabarito de posição dos passadores (D52)", () => {
  it("apontam só campos que existem no formulário, sem repetir", () => {
    for (const campos of [CAMPOS_DO_BATENTE, CAMPOS_DO_BERCO]) {
      expect(new Set(campos).size).toBe(campos.length);
      for (const campo of campos) expect(nomesDosCampos.has(campo), campo).toBe(true);
      expect(campos).toContain("impressora.comprimento_max_peca");
    }
    expect(CAMPOS_DO_BERCO).toContain("passador.orelha");
  });

  it("peça que não dá para fazer vira aviso (geometria forçada)", () => {
    const d = diagnosticar(entradaCom({}));
    if (d.g === undefined) throw new Error("configuração padrão não calculou");
    // Berço de 151 mm e batente de 140,4 mm: com 145 mm de peça máxima só o berço fica de fora.
    const soBerco = avisosDosGabaritos({ ...d.g, lmax: 145 }, { apara_forro: 15 });
    expect(soBerco).toEqual([
      {
        tipo: "aviso",
        texto:
          "O berço do passador não será gerado: o berço do passador não cabe no comprimento máximo de peça da impressora.",
        campos: CAMPOS_DO_BERCO,
      },
    ]);
    const osDois = avisosDosGabaritos({ ...d.g, lmax: 130 }, { apara_forro: 15 });
    expect(osDois.find((a) => /^O batente de ponta da tira não será gerado: /.test(a.texto))?.campos).toBe(
      CAMPOS_DO_BATENTE,
    );
    expect(osDois.some((a) => /^O berço do passador não será gerado: /.test(a.texto))).toBe(true);
    // Orelha curta demais para o bolso.
    const curta = avisosDosGabaritos({ ...d.g, wy: d.g.c / 2 + d.g.fw + 2 }, { apara_forro: 15 });
    expect(curta.map((a) => a.texto)).toEqual([
      "O berço do passador não será gerado: a orelha do passador é curta demais para o berço segurar.",
    ]);
  });

  it("posições dos passadores: as mesmas do resumo e da lista de corte do gerar.py", () => {
    const d = diagnosticar(entradaCom({}));
    if (d.g === undefined) throw new Error("configuração padrão não calculou");
    const g = d.g;
    const posicoes = posicoesDosPassadores(g);
    expect(posicoes).toHaveLength(g.est.length);
    // Tira de xe + pf + 0,5 em diante (montagem); estação em x.
    posicoes.forEach((p, i) => expect(p).toBeCloseTo(g.est[i]![0] - (g.xe + g.pf + 0.5), 12));
    // Primeira estação a 120 mm da face da ponteira (balanço), menos fundo da ponteira e meio milímetro.
    expect(posicoes[0]).toBeCloseTo(g.balanco - g.pf - 0.5, 9);
    // Simétrico: a última fica à mesma distância da ponta direita da tira.
    expect(g.Lf - posicoes.at(-1)!).toBeCloseTo(posicoes[0]!, 9);
    for (let i = 1; i < posicoes.length; i++) expect(posicoes[i]!).toBeGreaterThan(posicoes[i - 1]!);
  });

  it("lembretes: quantidade, distâncias e sentido do passador", () => {
    expect(textoDoBatente({ Lf: 2251.4 })).toBe(
      "Imprima 2 e parafuse numa tábua reta, um em cada ponta da tira. A face onde a ponta encosta, " +
        "no da esquerda, é a origem das posições dos berços. O outro fica com a face a " +
        "2251,4 mm da primeira: a tira cortada certa entra justa entre os dois.",
    );
    const g = { est: [[150, false], [700.26, true], [1250, false]] as Estacao[], xe: 28, pf: 1.5 };
    expect(textoDoBerco(g)).toBe(
      "Imprima 3, um por estação. Parafuse na tábua com a fenda do topo a 120, 670,3, 1220 mm da " +
        "face do batente da esquerda. Encaixe as orelhas do passador nos bolsos com as placas dos " +
        "rasgos para o lado oposto a esse batente, cole e tire a tira para cima.",
    );
    const d = diagnosticar(entradaCom({}));
    if (d.g === undefined) throw new Error("configuração padrão não calculou");
    expect(lembreteDaPeca("gabarito_batente", CONFIG_PADRAO, d.g)).toBe(textoDoBatente(d.g));
    expect(lembreteDaPeca("gabarito_berco", CONFIG_PADRAO, d.g)).toBe(textoDoBerco(d.g));
  });

  it("todo gabarito tem lembrete de uso", () => {
    const d = diagnosticar(entradaCom({}));
    if (d.g === undefined) throw new Error("configuração padrão não calculou");
    for (const gabarito of GABARITOS) {
      expect(lembreteDaPeca(gabarito, CONFIG_PADRAO, d.g).length, gabarito).toBeGreaterThan(40);
    }
  });
});

describe("guias de furação do perfil U (D53)", () => {
  it("apontam só campos que existem no formulário, sem repetir", () => {
    for (const campos of [CAMPOS_DA_GUIA_DO_FUNDO, CAMPOS_DA_GUIA_DAS_ABAS]) {
      expect(new Set(campos).size).toBe(campos.length);
      for (const campo of campos) expect(nomesDosCampos.has(campo), campo).toBe(true);
      expect(campos).toContain("guia.perfil_largura");
    }
  });

  it("guia que não dá para fazer vira aviso, com artigo e concordância no feminino", () => {
    const d = diagnosticar(entradaCom({}));
    if (d.g === undefined) throw new Error("configuração padrão não calculou");
    const curta = avisosDosGabaritos({ ...d.g, tr_lingua: 6 }, { apara_forro: 15 });
    expect(curta).toEqual([
      {
        tipo: "aviso",
        texto:
          "A guia de furação das abas do perfil U não será gerada: o furo do parafuso da língua da travessa não cabe na aba do perfil U.",
        campos: CAMPOS_DA_GUIA_DAS_ABAS,
      },
    ]);
    expect(textoDoGabaritoRecusado("guia_furo_fundo", "não cabe")).toBe(
      "A guia de furação do fundo do perfil U não será gerada: não cabe.",
    );
    const pequena = avisosDosGabaritos({ ...d.g, lmax: 30 }, { apara_forro: 15 });
    expect(pequena.find((a) => /fundo do perfil U/.test(a.texto))?.campos).toBe(CAMPOS_DA_GUIA_DO_FUNDO);
    // Todo aviso de gabarito recusado concorda com o nome da peça.
    for (const aviso of pequena) {
      expect(aviso.texto).toMatch(/^(O .* não será gerado|A guia .* não será gerada): /);
    }
  });

  it("furos do fundo: um no meio de cada suporte, a partir da ponta de baixo", () => {
    const d = diagnosticar(entradaCom({}));
    if (d.g === undefined) throw new Error("configuração padrão não calculou");
    const g = d.g;
    const furos = furosDoFundoDoPerfil(g);
    expect(furos).toHaveLength(g.n_sup);
    furos.forEach((z, i) => expect(z).toBeCloseTo(g.sup_z[i]! + g.sup_comp / 2, 12));
    // Todos dentro da guia, abaixo da travessa.
    for (const z of furos) {
      expect(z).toBeGreaterThan(0);
      expect(z).toBeLessThan(g.z_tr);
    }
  });

  it("lembretes: cotas, broca piloto e furo final", () => {
    expect(textoDaGuiaDoFundo({ sup_z: [6, 450.25, 900], sup_comp: 44 })).toBe(
      "Em cada guia, risque as costas do perfil a 28, 472,3, 922 mm da ponta de baixo (3 suportes). " +
        "Encaixe a peça pelas costas do perfil, alinhe as fendas laterais com o risco e fure com broca " +
        "de 3 mm pelo furo-guia. Tire a peça e alargue o furo para 3,5 mm.",
    );
    const d = diagnosticar(entradaCom({}));
    if (d.g === undefined) throw new Error("configuração padrão não calculou");
    expect(textoDaGuiaDasAbas(d.g)).toBe(
      "Encaixe a peça na ponta de cima de cada guia, pelas costas do perfil, com a tampa encostada na " +
        "ponta, e fure as duas abas de uma vez com broca de 3 mm pelo furo-guia. Tire a peça e alargue os " +
        "furos para 4,5 mm: é por onde passa o parafuso da língua da travessa. O furo fica a 29 mm da " +
        "ponta e a 4,5 mm da borda da aba.",
    );
    expect(lembreteDaPeca("guia_furo_fundo", CONFIG_PADRAO, d.g)).toBe(textoDaGuiaDoFundo(d.g));
    expect(lembreteDaPeca("guia_furo_aba", CONFIG_PADRAO, d.g)).toBe(textoDaGuiaDasAbas(d.g));
  });
});

describe("calço da folga de dilatação (D55)", () => {
  it("aponta só campos que existem no formulário, sem repetir", () => {
    expect(new Set(CAMPOS_DO_CALCO).size).toBe(CAMPOS_DO_CALCO.length);
    for (const campo of CAMPOS_DO_CALCO) expect(nomesDosCampos.has(campo), campo).toBe(true);
  });

  it("calço que não cabe vira aviso (geometria forçada)", () => {
    const d = diagnosticar(entradaCom({}));
    if (d.g === undefined) throw new Error("configuração padrão não calculou");
    const avisos = avisosDosGabaritos({ ...d.g, lmax: 45 }, { apara_forro: 15 });
    const doCalco = avisos.filter((a) => /calço/.test(a.texto));
    expect(doCalco).toEqual([
      {
        tipo: "aviso",
        texto:
          "O calço da folga de dilatação não será gerado: o calço da folga de dilatação não cabe no comprimento máximo de peça da impressora.",
        campos: CAMPOS_DO_CALCO,
      },
    ]);
  });

  it("lembrete: quantidade, espessura a conferir e como usar", () => {
    expect(textoDoCalco({ folga_p: 4.762 })).toBe(
      "Imprima 2 deitados e confira a espessura com paquímetro: 4,8 mm. Em dia de temperatura amena, " +
        "com a lâmina aberta, enfie um em cada ponta da mesma lâmina, entre a ponteira e a boca do " +
        "perfil U, com o pino na fenda. Ajuste os parafusos de pressão das guias até os dois entrarem " +
        "justos, sem prender, e tire os calços.",
    );
    const d = diagnosticar(entradaCom({}));
    if (d.g === undefined) throw new Error("configuração padrão não calculou");
    expect(lembreteDaPeca("calco_dilatacao", CONFIG_PADRAO, d.g)).toBe(textoDoCalco(d.g));
  });
});

describe("gabarito de corte do forro (D50)", () => {
  it("aponta só campos que existem no formulário, sem repetir", () => {
    expect(new Set(CAMPOS_DO_GABARITO_DE_CORTE).size).toBe(CAMPOS_DO_GABARITO_DE_CORTE.length);
    for (const campo of CAMPOS_DO_GABARITO_DE_CORTE) expect(nomesDosCampos.has(campo), campo).toBe(true);
    expect(CAMPOS_DO_GABARITO_DE_CORTE).toContain("gabaritos.apara_forro");
  });

  it("configuração padrão: nenhum aviso de gabarito", () => {
    const d = diagnosticar(entradaCom({}));
    expect(d.g).toBeDefined();
    expect(d.problemas.some((p) => /gabarito/i.test(p.texto))).toBe(false);
  });

  it("gabarito que não dá para fazer vira aviso (geometria forçada: o cálculo barra antes)", () => {
    const d = diagnosticar(entradaCom({}));
    if (d.g === undefined) throw new Error("configuração padrão não calculou");
    expect(avisosDosGabaritos(d.g, { apara_forro: 15 })).toEqual([]);
    // Peça máxima de 110 mm: o gabarito de 120 mm de largura não cabe.
    const naoCabe = avisosDosGabaritos({ ...d.g, lmax: 110 }, { apara_forro: 15 });
    expect(naoCabe.filter((a) => /gabarito de corte do forro/.test(a.texto))).toEqual([
      {
        tipo: "aviso",
        texto:
          "O gabarito de corte do forro não será gerado: o gabarito de corte não cabe no comprimento máximo de peça da impressora.",
        campos: CAMPOS_DO_GABARITO_DE_CORTE,
      },
    ]);
    const fendas = avisosDosGabaritos({ ...d.g, c: 58 }, { apara_forro: 60 });
    expect(fendas).toHaveLength(1);
    expect(fendas[0]!.texto).toMatch(/fendas/);
  });

  it("nas configurações que calculam, o gabarito sai (a recusa não foi atingida)", () => {
    let calculadas = 0;
    for (const variacao of lerReferenciaDePecas().variacoes) {
      for (const apara of [3, 15, 60]) {
        const config = structuredClone(variacao.config) as Record<string, unknown>;
        config["gabaritos"] = { apara_forro: apara };
        const d = diagnosticar(config);
        if (d.g === undefined) continue;
        calculadas += 1;
        expect(d.problemas.some((p) => /gabarito/i.test(p.texto)), variacao.nome).toBe(false);
      }
    }
    expect(calculadas).toBeGreaterThanOrEqual(57);
  });

  it("apara fora do intervalo é erro do campo, não aviso", () => {
    const d = diagnosticar(entradaCom({ "gabaritos.apara_forro": "80" }));
    expect(d.g).toBeUndefined();
    expect(d.porCampo.get("gabaritos.apara_forro")).toMatch(/3 a 60/);
  });

  it("textos", () => {
    expect(textoDoGabaritoRecusado("gabarito_corte", "não cabe")).toBe(
      "O gabarito de corte do forro não será gerado: não cabe.",
    );
    expect(textoDoGabaritoRecusado("gabarito_passo", "não cabe")).toBe(
      "O gabarito de passo dos cordões não será gerado: não cabe.",
    );
    expect(textoDasNervuras(22.5, 100)).toBe(
      "Antes de imprimir, confira no forro se os cortes a 22,5 mm e a 100 mm da borda caem " +
        "entre nervuras; se um cair sobre nervura, mude a apara ou a largura da tira.",
    );
  });
});
