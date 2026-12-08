import type { Config } from "./config";

/**
 * Configuração inicial da aplicação: cópia de `config_janela_233x144.json`.
 * Um teste confere que continua igual ao arquivo de referência.
 */
export const CONFIG_PADRAO: Config = {
  "nome": "janela_233x144",
  "vao": {
    "largura": 2330,
    "altura": 1440,
    "profundidade": 160,
    "cabos": 3
  },
  "impressora": {
    "mesa": 300,
    "comprimento_max_peca": 280,
    "casca_mm": 1.2,
    "preenchimento_percentual": 20,
    "perda_percentual": 10
  },
  "material": {
    "densidade_g_cm3": 1.27,
    "preco_kg": 70
  },
  "lamina": {
    "largura": 100,
    "espessura": 8,
    "casca_mm": 0.5,
    "massa_kg_m2": 1.8,
    "modulo_elasticidade_mpa": 2500,
    "angulo_fechada_graus": 70,
    "sobreposicao_min": 24,
    "regua_largura": 200,
    "regua_comprimento": 3000,
    "reguas_por_caixa": 10,
    "preco_caixa": 240,
    "dilatacao_mm_m_c": 0.07,
    "variacao_temperatura_c": 40
  },
  "ponteira": {
    "parede": 0.8,
    "fundo": 1.2,
    "bolso": 12,
    "pino_diametro": 8,
    "pino_comprimento": 14
  },
  "passador": {
    "orelha": 5
  },
  "guia": {
    "perfil_largura": 11,
    "perfil_altura": 22,
    "perfil_parede": 1.0,
    "barra_comprimento": 6000,
    "preco_barra": 54.58,
    "suporte_parede": 2.4,
    "suporte_fundo": 4
  },
  "cabo": {
    "diametro": 2,
    "tensao_n": 500
  },
  "fixacao": {
    "afastamento_nominal": 8,
    "parafuso_parede_diametro": 5,
    "parafuso_pressao_diametro": 6,
    "porca_chave": 10,
    "porca_altura": 5
  },
  "travessa": {
    "altura": 46,
    "parede": 2.4,
    "folga_topo": 2,
    "eixo_diametro": 8
  },
  "cordoes": {
    "espacamento_diametro": 1.5,
    "elevacao_diametro": 3
  },
  "barra_inferior": {
    "lastro_kg_m": 0.12,
    "lastro_espessura": 13
  },
  "folgas": {
    "encaixe": 0.2,
    "pilha": 0.3
  },
  "vento": {
    "pressao_pa": 300
  },
  // Só da aplicação: não está no arquivo de referência (D50).
  "gabaritos": {
    "apara_forro": 15
  },
  "motor": {
    "carretel_diametro": 18,
    "carretel_canaleta": 70,
    "cordao_diametro": 4,
    "elevacao_torque_nm": 2.02,
    "elevacao_rpm": 14.4,
    "inclinacao_torque_nm": 1.56,
    "inclinacao_rpm": 7.5
  }
};
