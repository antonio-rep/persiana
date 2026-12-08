import { describe, expect, it } from "vitest";
import { lerConfigDeReferencia } from "../../teste/referencia";
import { camposComLimite, camposDaAplicacao } from "./config";
import type { Config } from "./config";
import { CONFIG_PADRAO } from "./config-padrao";
import {
  MAX_CARACTERES_DO_LINK,
  NOME_DO_PROJETO_DO_LINK,
  VERSAO_DO_LINK,
  fragmentoDoProjeto,
  lerFragmento,
  linkDoProjeto,
} from "./link";
import { validarConfig } from "./validacao";

function configDe(arquivo: "config.json" | "config_janela_233x144.json"): Config {
  const r = validarConfig(lerConfigDeReferencia(arquivo));
  if (!r.ok) throw new Error("referência inválida");
  return r.config;
}

function copia(config: Config): Config {
  return structuredClone(config);
}

function com(mudar: (c: Config) => void): Config {
  const c = copia(CONFIG_PADRAO);
  mudar(c);
  return c;
}

const todosOsCampos = [...camposComLimite(), ...camposDaAplicacao()];

/** Motivo da recusa, ou o estado quando não é recusa. */
function motivo(fragmento: string): string {
  const r = lerFragmento(fragmento);
  return r.estado === "invalido" ? r.motivo : r.estado;
}

describe("formato do link", () => {
  it(`versão ${VERSAO_DO_LINK} vale para estes padrões: se um valor mudar, subir VERSAO_DO_LINK`, () => {
    // Campo ausente no link vale o padrão. Valor de padrão que muda sem a
    // versão subir faz link antigo abrir com medida trocada, em silêncio.
    // Campo novo (linha a mais) não muda o significado de link antigo: só
    // atualizar o retrato. Valor alterado ou campo removido: subir a versão.
    const padroes = todosOsCampos.map(({ secao, chave }) => {
      const valores = CONFIG_PADRAO[secao] as unknown as Record<string, number>;
      return `${secao}.${chave}=${String(valores[chave])}`;
    });
    expect(VERSAO_DO_LINK).toBe(1);
    expect(padroes.join("\n")).toMatchInlineSnapshot(`
      "vao.largura=2330
      vao.altura=1440
      vao.profundidade=160
      vao.cabos=3
      impressora.mesa=300
      impressora.comprimento_max_peca=280
      impressora.casca_mm=1.2
      impressora.preenchimento_percentual=20
      impressora.perda_percentual=10
      material.densidade_g_cm3=1.27
      material.preco_kg=70
      lamina.largura=100
      lamina.espessura=8
      lamina.casca_mm=0.5
      lamina.massa_kg_m2=1.8
      lamina.modulo_elasticidade_mpa=2500
      lamina.dilatacao_mm_m_c=0.07
      lamina.variacao_temperatura_c=40
      lamina.angulo_fechada_graus=70
      lamina.sobreposicao_min=24
      lamina.regua_largura=200
      lamina.regua_comprimento=3000
      lamina.reguas_por_caixa=10
      lamina.preco_caixa=240
      ponteira.parede=0.8
      ponteira.fundo=1.2
      ponteira.bolso=12
      ponteira.pino_diametro=8
      ponteira.pino_comprimento=14
      passador.orelha=5
      guia.perfil_largura=11
      guia.perfil_altura=22
      guia.perfil_parede=1
      guia.barra_comprimento=6000
      guia.preco_barra=54.58
      guia.suporte_parede=2.4
      guia.suporte_fundo=4
      cabo.diametro=2
      cabo.tensao_n=500
      fixacao.afastamento_nominal=8
      fixacao.parafuso_parede_diametro=5
      fixacao.parafuso_pressao_diametro=6
      fixacao.porca_chave=10
      fixacao.porca_altura=5
      travessa.altura=46
      travessa.parede=2.4
      travessa.folga_topo=2
      travessa.eixo_diametro=8
      cordoes.espacamento_diametro=1.5
      cordoes.elevacao_diametro=3
      barra_inferior.lastro_kg_m=0.12
      barra_inferior.lastro_espessura=13
      folgas.encaixe=0.2
      folgas.pilha=0.3
      vento.pressao_pa=300
      gabaritos.apara_forro=15
      motor.carretel_diametro=18
      motor.carretel_canaleta=70
      motor.cordao_diametro=4
      motor.elevacao_torque_nm=2.02
      motor.elevacao_rpm=14.4
      motor.inclinacao_torque_nm=1.56
      motor.inclinacao_rpm=7.5"
    `);
  });

  it("nomes de seção e de campo cabem na forma aceita na leitura", () => {
    for (const { secao, chave } of todosOsCampos) {
      expect(secao, secao).toMatch(/^[a-z][a-z0-9_]{0,39}$/);
      expect(chave, `${secao}.${chave}`).toMatch(/^[a-z][a-z0-9_]{0,39}$/);
    }
  });

  it("o nome do projeto do link passa na validação", () => {
    expect(validarConfig({ ...CONFIG_PADRAO, nome: NOME_DO_PROJETO_DO_LINK }).ok).toBe(true);
  });
});

describe("fragmentoDoProjeto", () => {
  it("configuração padrão: só a versão", () => {
    expect(fragmentoDoProjeto(CONFIG_PADRAO)).toBe("p=1");
  });

  it("só o que difere do padrão, na ordem das tabelas", () => {
    const config = com((c) => {
      c.vento.pressao_pa = 450;
      c.vao.altura = 1000;
      c.vao.largura = 1200;
      c.folgas.encaixe = 0.25;
      c.gabaritos.apara_forro = 20;
    });
    expect(fragmentoDoProjeto(config)).toBe(
      "p=1;vao.largura=1200;vao.altura=1000;folgas.encaixe=0.25;vento.pressao_pa=450;gabaritos.apara_forro=20",
    );
  });

  it("o nome do projeto nunca entra", () => {
    const config = com((c) => {
      c.nome = "cliente_fulano_rua_tal_123";
      c.vao.largura = 1200;
    });
    const fragmento = fragmentoDoProjeto(config);
    expect(fragmento).toBe("p=1;vao.largura=1200");
    expect(fragmento).not.toContain("fulano");
  });

  it("o que estiver a mais no objeto não entra", () => {
    const config = com((c) => {
      c.vao.largura = 1200;
    }) as Config & Record<string, unknown>;
    config["segredo"] = "x";
    (config.vao as unknown as Record<string, unknown>)["extra"] = 7;
    expect(fragmentoDoProjeto(config)).toBe("p=1;vao.largura=1200");
  });

  it("só usa caracteres que não precisam de codificação no endereço", () => {
    const config = com((c) => {
      for (const { secao, chave, limite } of todosOsCampos) {
        (c[secao] as unknown as Record<string, number>)[chave] = limite.min;
      }
      c.material.preco_kg = 1.5e-7;
    });
    const fragmento = fragmentoDoProjeto(config);
    expect(fragmento).toMatch(/^[a-z0-9_.=;-]+$/);
    expect(fragmento).toContain("material.preco_kg=1.5e-7");
    expect(encodeURIComponent(fragmento).replaceAll("%3D", "=").replaceAll("%3B", ";")).toBe(
      fragmento,
    );
  });

  it("todos os campos diferentes do padrão cabem com folga no tamanho aceito", () => {
    const config = com((c) => {
      for (const { secao, chave, limite } of todosOsCampos) {
        const valores = c[secao] as unknown as Record<string, number>;
        // Valor comprido e diferente do padrão.
        valores[chave] = limite.inteiro === true ? limite.max : limite.max - 0.0123456789;
      }
    });
    const fragmento = fragmentoDoProjeto(config);
    expect(fragmento.split(";")).toHaveLength(todosOsCampos.length + 1);
    expect(fragmento.length).toBeLessThan(MAX_CARACTERES_DO_LINK * 0.75);
    expect(lerFragmento(fragmento).estado).toBe("ok");
  });

  it("recusa número que não é finito, negativo ou ausente", () => {
    expect(() => fragmentoDoProjeto(com((c) => (c.vao.largura = Number.NaN)))).toThrow(TypeError);
    expect(() => fragmentoDoProjeto(com((c) => (c.vao.largura = Infinity)))).toThrow(TypeError);
    expect(() => fragmentoDoProjeto(com((c) => (c.vao.largura = -5)))).toThrow(TypeError);
    expect(() => fragmentoDoProjeto(com((c) => (c.vao.largura = 1e21)))).toThrow(TypeError);
    const semSecao = copia(CONFIG_PADRAO) as unknown as Record<string, unknown>;
    delete semSecao["vento"];
    expect(() => fragmentoDoProjeto(semSecao as unknown as Config)).toThrow(TypeError);
  });

  it("zero negativo sai como 0", () => {
    const config = com((c) => (c.vento.pressao_pa = -0));
    expect(fragmentoDoProjeto(config)).toBe("p=1;vento.pressao_pa=0");
  });
});

describe("linkDoProjeto", () => {
  const config = com((c) => (c.vao.largura = 1200));

  it("endereço da página mais o fragmento", () => {
    expect(linkDoProjeto("https://exemplo.github.io/persiana-3d/", config)).toBe(
      "https://exemplo.github.io/persiana-3d/#p=1;vao.largura=1200",
    );
  });

  it("tira a consulta e o fragmento que o endereço já tinha", () => {
    expect(linkDoProjeto("http://localhost:4173/index.html?x=1&y=2#p=1;vao.altura=900", config)).toBe(
      "http://localhost:4173/index.html#p=1;vao.largura=1200",
    );
  });
});

describe("lerFragmento", () => {
  it.each(["config.json", "config_janela_233x144.json"] as const)(
    "%s: ida e volta devolve as mesmas medidas, com o nome trocado",
    (arquivo) => {
      const config = configDe(arquivo);
      const lido = lerFragmento(`#${fragmentoDoProjeto(config)}`);
      expect(lido.estado).toBe("ok");
      if (lido.estado !== "ok") return;
      expect(lido.config).toEqual({ ...config, nome: NOME_DO_PROJETO_DO_LINK });
    },
  );

  it("ida e volta com cada campo no mínimo e no máximo", () => {
    for (const { secao, chave, limite } of todosOsCampos) {
      for (const valor of [limite.min, limite.max]) {
        const config = com((c) => {
          (c[secao] as unknown as Record<string, number>)[chave] = valor;
        });
        const lido = lerFragmento(fragmentoDoProjeto(config));
        expect(lido.estado, `${secao}.${chave}=${valor}`).toBe("ok");
        if (lido.estado === "ok") {
          expect(lido.config).toEqual({ ...config, nome: NOME_DO_PROJETO_DO_LINK });
        }
      }
    }
  });

  it("só a versão: configuração padrão", () => {
    const lido = lerFragmento("#p=1");
    expect(lido).toEqual({
      estado: "ok",
      config: { ...CONFIG_PADRAO, nome: NOME_DO_PROJETO_DO_LINK },
    });
  });

  it("aceita com ou sem o #, em qualquer ordem, e campo igual ao padrão", () => {
    const esperado = com((c) => {
      c.nome = NOME_DO_PROJETO_DO_LINK;
      c.vao.altura = 1000;
    });
    for (const f of [
      "p=1;vao.altura=1000",
      "#p=1;vao.altura=1000",
      "#p=1;vento.pressao_pa=300;vao.altura=1000",
    ]) {
      const lido = lerFragmento(f);
      expect(lido.estado, f).toBe("ok");
      if (lido.estado === "ok") expect(lido.config).toEqual(esperado);
    }
  });

  it("a configuração devolvida é objeto novo: mudar não altera o padrão", () => {
    const lido = lerFragmento("#p=1");
    if (lido.estado !== "ok") throw new Error("deveria abrir");
    lido.config.vao.largura = 999;
    expect(CONFIG_PADRAO.vao.largura).toBe(2330);
    expect(lerFragmento("#p=1")).not.toBe(lido);
  });

  it.each(["", "#", "#visor", "#medidas", "#P=1", "#q=1;vao.largura=1200", "# p=1", "#%70=1"])(
    "%j não é link de projeto",
    (f) => {
      expect(lerFragmento(f)).toEqual({ estado: "ausente" });
    },
  );

  it("recusa pelo tamanho antes de olhar o conteúdo", () => {
    const comprido = `#p=1;${"vao.largura=1200;".repeat(400)}`;
    expect(comprido.length).toBeGreaterThan(MAX_CARACTERES_DO_LINK);
    expect(motivo(comprido)).toBe("tamanho");
    const noLimite = `p=1;vao.largura=1200${";".repeat(MAX_CARACTERES_DO_LINK - 20)}`;
    expect(noLimite).toHaveLength(MAX_CARACTERES_DO_LINK);
    expect(motivo(noLimite)).toBe("forma");
  });

  it.each(["#p=2", "#p=2;vao.largura=1200", "#p=9999", "#p=10"])("%j: outra versão", (f) => {
    expect(motivo(f)).toBe("versao");
  });

  it.each([
    "#p=",
    "#p=0",
    "#p=01",
    "#p=1.0",
    "#p=-1",
    "#p=99999",
    "#p=um",
    "#p=1;",
    "#p=1;;vao.largura=1200",
    "#p=1;vao.largura=1200;",
    "#p=1&vao.largura=1200",
    "#p=1;vao.largura",
    "#p=1;vao.largura=",
    "#p=1;vao=1200",
    "#p=1;largura=1200",
    "#p=1;vao.largura.x=1200",
    "#p=1;Vao.largura=1200",
    "#p=1;vao.Largura=1200",
    "#p=1; vao.largura=1200",
    "#p=1;vao.largura =1200",
    "#p=1;vao.largura= 1200",
    "#p=1;vao.largura=1200 ",
    "#p=1;vao.largura=1200\n",
    "#p=1;vao.largura=1200%20",
    "#p=1;vao.largura%3D1200",
    "#p=1%3Bvao.largura=1200",
    "#p=1;__proto__.x=1",
    "#p=1;toString.length=1",
    "#p=1;vao.hasOwnProperty=1",
    "#p=1;vao.__proto__=1",
    "#p=1;vão.largura=1200",
    `#p=1;${"a".repeat(41)}.largura=1200`,
  ])("%j: fora da forma", (f) => {
    expect(motivo(f)).toBe("forma");
  });

  it.each([
    "+1200",
    "-1200",
    "01200",
    "1200.0",
    "1200.",
    ".5",
    "1,5",
    "1.2e3",
    "1e3",
    "1E3",
    "1e+3",
    "12e-1",
    "1e-1",
    "0x10",
    "1_200",
    "NaN",
    "Infinity",
    "null",
    "1200mm",
    "1.2.3",
    "1e-",
    "e-3",
    "1200.00000000000000000000001",
    "1234567890123",
    "٣",
  ])("número %j: fora da forma", (numero) => {
    expect(motivo(`#p=1;vao.largura=${numero}`)).toBe("forma");
  });

  it.each([
    "#p=1;janela.largura=1200",
    "#p=1;vao.diagonal=1200",
    "#p=1;nome.x=1",
    "#p=1;esquema.x=1",
    "#p=1;constructor.name=1",
    "#p=1;vao.constructor=1",
    "#p=1;vao.largura=1200;vao.largura=1200",
    "#p=1;vao.largura=1200;vao.altura=1000;vao.largura=1300",
  ])("%j: campo desconhecido ou repetido", (f) => {
    expect(motivo(f)).toBe("campo");
  });

  it("valor fora do limite: recusa com o erro da validação", () => {
    const lido = lerFragmento("#p=1;vao.largura=199;vao.cabos=1.5");
    expect(lido.estado).toBe("invalido");
    if (lido.estado !== "invalido" || lido.motivo !== "valor") throw new Error("motivo errado");
    expect(lido.erros.map((e) => [e.campo, e.codigo])).toEqual([
      ["vao.largura", "fora_do_intervalo"],
      ["vao.cabos", "nao_inteiro"],
    ]);
  });

  it("cada campo abaixo do mínimo ou acima do máximo é recusado", () => {
    for (const { secao, chave, limite } of todosOsCampos) {
      expect(motivo(`p=1;${secao}.${chave}=${String(limite.max + 1)}`), `${secao}.${chave}`).toBe(
        "valor",
      );
      if (limite.min >= 1) {
        expect(motivo(`p=1;${secao}.${chave}=${String(limite.min - 1)}`), `${secao}.${chave}`).toBe(
          "valor",
        );
      }
    }
  });

  it("um par ruim no meio recusa o link inteiro", () => {
    expect(motivo("#p=1;vao.largura=1200;vao.altura=abc;vao.cabos=2")).toBe("forma");
    expect(motivo("#p=1;vao.largura=1200;vao.altura=99999;vao.cabos=2")).toBe("valor");
  });
});
