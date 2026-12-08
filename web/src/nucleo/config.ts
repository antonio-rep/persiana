/**
 * Configuração da persiana e limites de cada campo.
 *
 * Seções e chaves são as mesmas dos arquivos `config*.json` do gerar.py, para
 * que um arquivo sirva aos dois programas. Medidas em mm, salvo indicação na
 * própria chave (`_kg_m2`, `_mpa`, `_graus`, `_percentual`, `_pa`, `_n`...).
 */
export interface Config {
  /** Nome da janela; vira nome de pasta e de arquivo. */
  nome: string;
  vao: {
    largura: number;
    altura: number;
    profundidade: number;
    /** Cabos tensionados intermediários (inteiro). */
    cabos: number;
  };
  impressora: {
    mesa: number;
    comprimento_max_peca: number;
    casca_mm: number;
    preenchimento_percentual: number;
    perda_percentual: number;
  };
  material: {
    densidade_g_cm3: number;
    preco_kg: number;
  };
  lamina: {
    largura: number;
    espessura: number;
    casca_mm: number;
    massa_kg_m2: number;
    modulo_elasticidade_mpa: number;
    angulo_fechada_graus: number;
    sobreposicao_min: number;
    regua_largura: number;
    regua_comprimento: number;
    /** Inteiro. */
    reguas_por_caixa: number;
    preco_caixa: number;
    dilatacao_mm_m_c: number;
    variacao_temperatura_c: number;
  };
  ponteira: {
    parede: number;
    fundo: number;
    bolso: number;
    pino_diametro: number;
    pino_comprimento: number;
  };
  passador: {
    orelha: number;
  };
  guia: {
    perfil_largura: number;
    perfil_altura: number;
    perfil_parede: number;
    barra_comprimento: number;
    preco_barra: number;
    suporte_parede: number;
    suporte_fundo: number;
  };
  cabo: {
    diametro: number;
    tensao_n: number;
  };
  fixacao: {
    afastamento_nominal: number;
    parafuso_parede_diametro: number;
    parafuso_pressao_diametro: number;
    porca_chave: number;
    porca_altura: number;
  };
  travessa: {
    altura: number;
    parede: number;
    folga_topo: number;
    eixo_diametro: number;
  };
  cordoes: {
    espacamento_diametro: number;
    elevacao_diametro: number;
  };
  barra_inferior: {
    lastro_kg_m: number;
    lastro_espessura: number;
  };
  folgas: {
    encaixe: number;
    pilha: number;
  };
  vento: {
    pressao_pa: number;
  };
  /**
   * Só da aplicação web: não existe no gerar.py, que ignora a seção. Opcional
   * no arquivo; a validação preenche com o padrão (D50).
   */
  gabaritos: {
    /** Distância da borda de fábrica ao primeiro corte do forro (tira a aba de pregar). */
    apara_forro: number;
  };
  /**
   * Motorização (D63, D64). Só da aplicação e opcional, como `gabaritos`.
   * Torque e rotação são os nominais da folha de dados do motor escolhido.
   */
  motor: {
    /** Diâmetro do núcleo do carretel de elevação. */
    carretel_diametro: number;
    /** Largura da canaleta do carretel, onde o cordão único enrola (D68). */
    carretel_canaleta: number;
    /** Diâmetro do cordão único que vai da argola ao carretel. */
    cordao_diametro: number;
    elevacao_torque_nm: number;
    elevacao_rpm: number;
    inclinacao_torque_nm: number;
    inclinacao_rpm: number;
  };
}

/** Seções que só a aplicação web conhece (D50). */
export type SecaoDaAplicacao = "gabaritos" | "motor";

/** Seções numéricas que o gerar.py também lê (tudo menos `nome` e as da aplicação). */
export type Secao = Exclude<keyof Config, "nome" | SecaoDaAplicacao>;

/** Qualquer seção numérica da configuração. */
export type QualquerSecao = Secao | SecaoDaAplicacao;

export interface Limite {
  /** Menor valor aceito, inclusive. */
  readonly min: number;
  /** Maior valor aceito, inclusive. */
  readonly max: number;
  /** Presente e `true` quando o campo só aceita número inteiro. */
  readonly inteiro?: true;
}

/**
 * Um limite para cada campo numérico. O tipo obriga a tabela a acompanhar
 * `Config`: campo novo sem limite, ou limite de campo que não existe, não compila.
 */
export type TabelaDeLimites = {
  readonly [S in Secao]: { readonly [K in keyof Config[S]]: Limite };
};

/**
 * Porta de `LIMITES` do gerar.py, mais os dois campos que `carregar_config`
 * exige inteiros. Um teste lê o gerar.py e confere que as duas tabelas são iguais.
 */
export const LIMITES: TabelaDeLimites = {
  vao: {
    largura: { min: 200, max: 6000 },
    altura: { min: 300, max: 4000 },
    profundidade: { min: 20, max: 1000 },
    cabos: { min: 0, max: 7, inteiro: true },
  },
  impressora: {
    mesa: { min: 100, max: 1000 },
    comprimento_max_peca: { min: 100, max: 1000 },
    casca_mm: { min: 0.4, max: 5 },
    preenchimento_percentual: { min: 0, max: 100 },
    perda_percentual: { min: 0, max: 100 },
  },
  material: {
    densidade_g_cm3: { min: 0.5, max: 3 },
    preco_kg: { min: 0, max: 100000 },
  },
  lamina: {
    largura: { min: 40, max: 250 },
    espessura: { min: 4, max: 15 },
    casca_mm: { min: 0.2, max: 2 },
    massa_kg_m2: { min: 0.5, max: 6 },
    modulo_elasticidade_mpa: { min: 500, max: 10000 },
    dilatacao_mm_m_c: { min: 0.01, max: 0.15 },
    variacao_temperatura_c: { min: 0, max: 80 },
    angulo_fechada_graus: { min: 45, max: 80 },
    sobreposicao_min: { min: 1, max: 100 },
    regua_largura: { min: 40, max: 500 },
    regua_comprimento: { min: 500, max: 8000 },
    reguas_por_caixa: { min: 1, max: 100, inteiro: true },
    preco_caixa: { min: 0, max: 100000 },
  },
  ponteira: {
    parede: { min: 0.6, max: 3 },
    fundo: { min: 0.8, max: 4 },
    bolso: { min: 8, max: 40 },
    pino_diametro: { min: 5, max: 14 },
    pino_comprimento: { min: 6, max: 30 },
  },
  passador: {
    orelha: { min: 3.5, max: 12 },
  },
  guia: {
    perfil_largura: { min: 8, max: 30 },
    perfil_altura: { min: 14, max: 60 },
    perfil_parede: { min: 0.8, max: 3 },
    barra_comprimento: { min: 1000, max: 7000 },
    preco_barra: { min: 0, max: 100000 },
    suporte_parede: { min: 1.6, max: 8 },
    suporte_fundo: { min: 3, max: 10 },
  },
  cabo: {
    diametro: { min: 1, max: 4 },
    tensao_n: { min: 100, max: 2000 },
  },
  fixacao: {
    afastamento_nominal: { min: 4, max: 25 },
    parafuso_parede_diametro: { min: 3, max: 8 },
    parafuso_pressao_diametro: { min: 4, max: 8 },
    porca_chave: { min: 6, max: 16 },
    porca_altura: { min: 2, max: 8 },
  },
  travessa: {
    altura: { min: 30, max: 100 },
    parede: { min: 2, max: 6 },
    folga_topo: { min: 0, max: 20 },
    eixo_diametro: { min: 5, max: 12 },
  },
  cordoes: {
    espacamento_diametro: { min: 0.8, max: 2.5 },
    elevacao_diametro: { min: 1.5, max: 4 },
  },
  barra_inferior: {
    lastro_kg_m: { min: 0, max: 5 },
    lastro_espessura: { min: 0, max: 30 },
  },
  folgas: {
    encaixe: { min: 0.05, max: 0.6 },
    pilha: { min: 0.1, max: 2 },
  },
  vento: {
    pressao_pa: { min: 0, max: 2000 },
  },
};

/** Limite de campo opcional: ausente no arquivo, vale o padrão. */
export interface LimiteComPadrao extends Limite {
  readonly padrao: number;
}

/**
 * Campos que só a aplicação web tem (D50). Todos opcionais no arquivo, com
 * valor padrão: os `config*.json` do gerar.py continuam abrindo.
 */
export const LIMITES_DA_APLICACAO: {
  readonly [S in SecaoDaAplicacao]: { readonly [K in keyof Config[S]]: LimiteComPadrao };
} = {
  gabaritos: {
    apara_forro: { min: 3, max: 60, padrao: 15 },
  },
  // Torque e rotação: os dos motores escolhidos na D67, pelo menor valor publicado.
  motor: {
    carretel_diametro: { min: 12, max: 60, padrao: 18 },
    carretel_canaleta: { min: 3, max: 120, padrao: 70 },
    cordao_diametro: { min: 2, max: 8, padrao: 4 },
    elevacao_torque_nm: { min: 0.2, max: 50, padrao: 2.02 },
    elevacao_rpm: { min: 1, max: 120, padrao: 14.4 },
    inclinacao_torque_nm: { min: 0.05, max: 20, padrao: 1.56 },
    inclinacao_rpm: { min: 1, max: 60, padrao: 7.5 },
  },
};

export interface CampoComLimite {
  secao: Secao;
  chave: string;
  limite: Limite;
}

export interface CampoDaAplicacao {
  secao: SecaoDaAplicacao;
  chave: string;
  limite: LimiteComPadrao;
}

/** Todos os campos só da aplicação, na ordem da tabela. */
export function camposDaAplicacao(): CampoDaAplicacao[] {
  const campos: CampoDaAplicacao[] = [];
  for (const secao of Object.keys(LIMITES_DA_APLICACAO) as SecaoDaAplicacao[]) {
    const daSecao: Readonly<Record<string, LimiteComPadrao>> = LIMITES_DA_APLICACAO[secao];
    for (const [chave, limite] of Object.entries(daSecao)) {
      campos.push({ secao, chave, limite });
    }
  }
  return campos;
}

/** Todos os campos numéricos, na ordem da tabela. */
export function camposComLimite(): CampoComLimite[] {
  const campos: CampoComLimite[] = [];
  for (const secao of Object.keys(LIMITES) as Secao[]) {
    const daSecao: Readonly<Record<string, Limite>> = LIMITES[secao];
    for (const [chave, limite] of Object.entries(daSecao)) {
      campos.push({ secao, chave, limite });
    }
  }
  return campos;
}
