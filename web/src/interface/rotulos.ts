import type { Config, Secao, SecaoDaAplicacao } from "../nucleo/config";

/** Unidades que a interface sabe mostrar. Vazio: grandeza sem unidade (contagem). */
export const UNIDADES = [
  "",
  "mm",
  "%",
  "°",
  "°C",
  "N",
  "N·m",
  "rpm",
  "Pa",
  "MPa",
  "R$",
  "R$/kg",
  "kg/m",
  "kg/m²",
  "g/cm³",
  "mm/(m·°C)",
] as const;
export type Unidade = (typeof UNIDADES)[number];

export interface RotuloDeCampo {
  readonly rotulo: string;
  readonly unidade: Unidade;
  /** Uma frase curta para quem não conhece o termo. */
  readonly ajuda?: string;
}

/**
 * Um título por seção e um rótulo por campo. O tipo acompanha `Config`:
 * campo novo sem rótulo, ou rótulo de campo que não existe, não compila.
 */
export type TabelaDeRotulos = {
  readonly [S in Secao]: {
    readonly titulo: string;
    readonly campos: { readonly [K in keyof Config[S]]: RotuloDeCampo };
  };
};

export const ROTULOS: TabelaDeRotulos = {
  vao: {
    titulo: "Vão da janela",
    campos: {
      largura: { rotulo: "Largura", unidade: "mm" },
      altura: { rotulo: "Altura", unidade: "mm" },
      profundidade: { rotulo: "Profundidade", unidade: "mm" },
      cabos: {
        rotulo: "Cabos guia",
        unidade: "",
        ajuda: "Cabos de aço esticados da verga ao peitoril, que seguram as lâminas contra o vento.",
      },
    },
  },
  impressora: {
    titulo: "Impressora",
    campos: {
      mesa: { rotulo: "Lado da mesa", unidade: "mm" },
      comprimento_max_peca: {
        rotulo: "Comprimento máximo de peça",
        unidade: "mm",
        ajuda: "No máximo o lado da mesa menos 10 mm.",
      },
      casca_mm: { rotulo: "Casca", unidade: "mm" },
      preenchimento_percentual: { rotulo: "Preenchimento", unidade: "%" },
      perda_percentual: {
        rotulo: "Perda prevista",
        unidade: "%",
        ajuda: "Brim, purga e peças que falham.",
      },
    },
  },
  material: {
    titulo: "Filamento",
    campos: {
      densidade_g_cm3: { rotulo: "Densidade", unidade: "g/cm³" },
      preco_kg: { rotulo: "Preço", unidade: "R$/kg" },
    },
  },
  lamina: {
    titulo: "Lâmina (forro de PVC)",
    campos: {
      largura: { rotulo: "Largura da tira", unidade: "mm" },
      espessura: { rotulo: "Espessura", unidade: "mm" },
      casca_mm: { rotulo: "Casca do forro", unidade: "mm" },
      massa_kg_m2: { rotulo: "Massa", unidade: "kg/m²" },
      modulo_elasticidade_mpa: { rotulo: "Módulo de elasticidade", unidade: "MPa" },
      dilatacao_mm_m_c: { rotulo: "Dilatação térmica", unidade: "mm/(m·°C)" },
      variacao_temperatura_c: {
        rotulo: "Variação de temperatura",
        unidade: "°C",
        ajuda: "Do dia mais frio ao sol pleno.",
      },
      angulo_fechada_graus: { rotulo: "Ângulo da lâmina fechada", unidade: "°" },
      sobreposicao_min: { rotulo: "Sobreposição mínima", unidade: "mm" },
      regua_largura: { rotulo: "Largura da régua", unidade: "mm" },
      regua_comprimento: { rotulo: "Comprimento da régua", unidade: "mm" },
      reguas_por_caixa: { rotulo: "Réguas por caixa", unidade: "" },
      preco_caixa: { rotulo: "Preço da caixa", unidade: "R$" },
    },
  },
  ponteira: {
    titulo: "Ponteira",
    campos: {
      parede: { rotulo: "Parede", unidade: "mm" },
      fundo: { rotulo: "Fundo", unidade: "mm" },
      bolso: { rotulo: "Profundidade do bolso", unidade: "mm" },
      pino_diametro: { rotulo: "Diâmetro do pino", unidade: "mm" },
      pino_comprimento: { rotulo: "Comprimento do pino", unidade: "mm" },
    },
  },
  passador: {
    titulo: "Passador",
    campos: {
      orelha: {
        rotulo: "Orelha",
        unidade: "mm",
        ajuda: "Aba onde prende o cordão de espaçamento.",
      },
    },
  },
  guia: {
    titulo: "Guia (perfil U de alumínio)",
    campos: {
      perfil_largura: { rotulo: "Largura do perfil", unidade: "mm" },
      perfil_altura: { rotulo: "Altura do perfil", unidade: "mm" },
      perfil_parede: { rotulo: "Parede do perfil", unidade: "mm" },
      barra_comprimento: { rotulo: "Comprimento da barra", unidade: "mm" },
      preco_barra: { rotulo: "Preço da barra", unidade: "R$" },
      suporte_parede: { rotulo: "Parede do suporte", unidade: "mm" },
      suporte_fundo: { rotulo: "Fundo do suporte", unidade: "mm" },
    },
  },
  cabo: {
    titulo: "Cabo guia",
    campos: {
      diametro: { rotulo: "Diâmetro", unidade: "mm" },
      tensao_n: { rotulo: "Tensão", unidade: "N" },
    },
  },
  fixacao: {
    titulo: "Fixação na parede",
    campos: {
      afastamento_nominal: { rotulo: "Afastamento da parede", unidade: "mm" },
      parafuso_parede_diametro: { rotulo: "Diâmetro do parafuso de parede", unidade: "mm" },
      parafuso_pressao_diametro: { rotulo: "Diâmetro do parafuso de pressão", unidade: "mm" },
      porca_chave: { rotulo: "Chave da porca", unidade: "mm" },
      porca_altura: { rotulo: "Altura da porca", unidade: "mm" },
    },
  },
  travessa: {
    titulo: "Travessa (calha superior)",
    campos: {
      altura: { rotulo: "Altura", unidade: "mm" },
      parede: { rotulo: "Parede", unidade: "mm" },
      folga_topo: { rotulo: "Folga no topo", unidade: "mm" },
      eixo_diametro: { rotulo: "Diâmetro do eixo", unidade: "mm" },
    },
  },
  cordoes: {
    titulo: "Cordões",
    campos: {
      espacamento_diametro: { rotulo: "Diâmetro do cordão de espaçamento", unidade: "mm" },
      elevacao_diametro: { rotulo: "Diâmetro do cordão de elevação", unidade: "mm" },
    },
  },
  barra_inferior: {
    titulo: "Lâmina inferior",
    campos: {
      lastro_kg_m: { rotulo: "Lastro", unidade: "kg/m" },
      lastro_espessura: { rotulo: "Altura do lastro", unidade: "mm" },
    },
  },
  folgas: {
    titulo: "Folgas de impressão",
    campos: {
      encaixe: { rotulo: "Encaixe", unidade: "mm" },
      pilha: {
        rotulo: "Pilha",
        unidade: "mm",
        ajuda: "Folga entre lâminas empilhadas, com a persiana recolhida.",
      },
    },
  },
  vento: {
    titulo: "Vento",
    campos: {
      pressao_pa: {
        rotulo: "Pressão de projeto",
        unidade: "Pa",
        ajuda: "300 Pa equivalem a vento de cerca de 80 km/h.",
      },
    },
  },
};

/** O mesmo para as seções só da aplicação (D50). */
export const ROTULOS_DA_APLICACAO: {
  readonly [S in SecaoDaAplicacao]: {
    readonly titulo: string;
    readonly campos: { readonly [K in keyof Config[S]]: RotuloDeCampo };
  };
} = {
  gabaritos: {
    titulo: "Gabaritos",
    campos: {
      apara_forro: {
        rotulo: "Apara da borda do forro",
        unidade: "mm",
        ajuda:
          "Distância da borda de fábrica ao primeiro corte, que tira a aba de pregar. Meça no seu forro.",
      },
    },
  },
  motor: {
    titulo: "Motorização (opcional)",
    campos: {
      carretel_diametro: {
        rotulo: "Núcleo do carretel",
        unidade: "mm",
        ajuda: "Diâmetro onde o cordão começa a enrolar. Menor pede menos torque e dá mais voltas.",
      },
      carretel_canaleta: {
        rotulo: "Canaleta do carretel",
        unidade: "mm",
        ajuda: "Largura onde o cordão enrola. Estreita empilha o cordão em camadas e aumenta o raio no fim da subida.",
      },
      cordao_diametro: {
        rotulo: "Cordão do carretel",
        unidade: "mm",
        ajuda: "Diâmetro do cordão único que vai da argola dos cordões de elevação ao carretel.",
      },
      elevacao_torque_nm: {
        rotulo: "Motor de recolher: torque nominal",
        unidade: "N·m",
        ajuda: "Da folha de dados do motor, na tensão de uso. 1 kgf·cm = 0,098 N·m.",
      },
      elevacao_rpm: {
        rotulo: "Motor de recolher: rotação",
        unidade: "rpm",
        ajuda: "Rotação com carga, da folha de dados.",
      },
      inclinacao_torque_nm: {
        rotulo: "Motor de inclinar: torque nominal",
        unidade: "N·m",
        ajuda: "Da folha de dados do motor, na tensão de uso. 1 kgf·cm = 0,098 N·m.",
      },
      inclinacao_rpm: {
        rotulo: "Motor de inclinar: rotação",
        unidade: "rpm",
        ajuda: "Rotação com carga, da folha de dados.",
      },
    },
  },
};
