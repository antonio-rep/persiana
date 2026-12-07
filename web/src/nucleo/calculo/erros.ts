/**
 * Erros e avisos do cálculo. No gerar.py, `erro()` imprime e encerra o
 * programa e `aviso()` imprime e acumula; aqui o erro vira exceção interna,
 * capturada por `calcular()`, e os avisos vão para uma lista.
 */

/** Um código por verificação do `calcular()` do gerar.py. Estão todas portadas. */
export type CodigoErroCalculo =
  | "lmax_maior_que_mesa"
  | "casca_do_forro_grossa"
  | "pino_grosso_para_ponteira"
  // parte 2: guia, suporte, fixação
  | "pino_justo_no_perfil"
  | "pino_curto_para_dilatacao"
  | "pino_encosta_no_fundo"
  | "afastamento_pequeno"
  | "porca_alta_para_suporte"
  // parte 2: travessa
  | "perfil_raso_para_lingua"
  | "travessa_baixa_para_tambor"
  | "cordoes_se_cruzam"
  | "lamina_estreita_para_travessa"
  // parte 3: largura e estações
  | "vao_estreito"
  | "lamina_maior_que_regua"
  | "estacoes_proximas"
  | "vao_estreito_para_estacoes_das_pontas"
  // parte 3: altura e suportes
  | "sobreposicao_grande"
  | "vao_baixo"
  | "vao_baixo_para_suportes"
  | "barra_curta_para_guia"
  // parte 3: segmentos da travessa
  | "travessa_sem_divisao"
  // parte 4: compra do forro
  | "regua_menor_que_lamina";

/** Um código por `aviso()` do gerar.py. */
export type CodigoAviso =
  | "pino_folgado_no_perfil"
  // parte 4: estimativas
  | "flecha_por_vento"
  | "flecha_por_peso"
  | "fresta_pequena"
  | "cabo_cede_com_vento"
  | "puxada_pesada"
  | "mais_fundo_que_o_vao";

export class ErroDeCalculo extends Error {
  readonly codigo: CodigoErroCalculo;

  constructor(codigo: CodigoErroCalculo, mensagem: string) {
    super(mensagem);
    this.name = "ErroDeCalculo";
    this.codigo = codigo;
  }
}

export interface Aviso {
  codigo: CodigoAviso;
  mensagem: string;
}

/** Acumulador de avisos passado a cada parte do cálculo. */
export interface Contexto {
  avisos: Aviso[];
}
