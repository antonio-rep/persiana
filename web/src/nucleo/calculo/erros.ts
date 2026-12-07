/**
 * Erros e avisos do cálculo. No gerar.py, `erro()` imprime e encerra o
 * programa e `aviso()` imprime e acumula; aqui o erro vira exceção interna,
 * capturada por `calcular()`, e os avisos vão para uma lista.
 *
 * Cada erro e aviso leva um código, os números que a mensagem cita (crus, sem
 * arredondar) e uma mensagem pronta. A interface monta o próprio texto a
 * partir do código e dos números, com os rótulos do formulário (D34); a
 * `mensagem` daqui cita os campos pelo nome do arquivo de configuração e serve
 * a quem não tem interface (worker, registro, testes).
 */

/** Código sem número associado. */
export type SemValores = Readonly<Record<never, never>>;

/**
 * Um código por verificação do `calcular()` do gerar.py (estão todas
 * portadas), com os números que a mensagem cita. Medidas em mm.
 */
export interface ValoresDoErro {
  lmax_maior_que_mesa: SemValores;
  casca_do_forro_grossa: SemValores;
  pino_grosso_para_ponteira: SemValores;
  // parte 2: guia, suporte, fixação
  pino_justo_no_perfil: { readonly diametro_maximo: number };
  pino_curto_para_dilatacao: { readonly comprimento_minimo: number };
  pino_encosta_no_fundo: SemValores;
  afastamento_pequeno: { readonly afastamento_minimo: number };
  porca_alta_para_suporte: SemValores;
  // parte 2: travessa
  perfil_raso_para_lingua: SemValores;
  travessa_baixa_para_tambor: { readonly altura_minima: number };
  cordoes_se_cruzam: SemValores;
  lamina_estreita_para_travessa: SemValores;
  // parte 3: largura e estações
  vao_estreito: SemValores;
  lamina_maior_que_regua: { readonly comprimento_da_lamina: number };
  estacoes_proximas: SemValores;
  vao_estreito_para_estacoes_das_pontas: SemValores;
  // parte 3: altura e suportes
  sobreposicao_grande: SemValores;
  vao_baixo: SemValores;
  vao_baixo_para_suportes: SemValores;
  barra_curta_para_guia: SemValores;
  // parte 3: segmentos da travessa
  travessa_sem_divisao: SemValores;
  // parte 4: compra do forro
  regua_menor_que_lamina: SemValores;
}

export type CodigoErroCalculo = keyof ValoresDoErro;

/** Um código por `aviso()` do gerar.py, com os números que a mensagem cita. */
export interface ValoresDoAviso {
  /** mm de folga por lado */
  pino_folgado_no_perfil: { readonly folga: number };
  // parte 4: estimativas
  flecha_por_vento: { readonly flecha: number };
  flecha_por_peso: { readonly flecha: number };
  fresta_pequena: { readonly fresta: number };
  /** Pa e mm */
  cabo_cede_com_vento: { readonly pressao: number; readonly flecha: number };
  /** kgf e kg */
  puxada_pesada: { readonly forca: number; readonly massa: number };
  mais_fundo_que_o_vao: { readonly profundidade: number; readonly vao: number };
}

export type CodigoAviso = keyof ValoresDoAviso;

/** Erro de cálculo como `calcular()` devolve: o código decide a forma de `valores`. */
export type ErroCalculado = {
  [C in CodigoErroCalculo]: {
    readonly codigo: C;
    readonly mensagem: string;
    readonly valores: ValoresDoErro[C];
  };
}[CodigoErroCalculo];

export type Aviso = {
  [C in CodigoAviso]: {
    readonly codigo: C;
    readonly mensagem: string;
    readonly valores: ValoresDoAviso[C];
  };
}[CodigoAviso];

/** Argumento `valores`: obrigatório quando o código tem números, proibido quando não tem. */
type ArgumentoDeValores<C extends CodigoErroCalculo> = keyof ValoresDoErro[C] extends never
  ? []
  : [valores: ValoresDoErro[C]];

/** Argumentos aceitos pelo construtor: um formato por código. */
type ArgumentosDoErro = {
  [C in CodigoErroCalculo]: [codigo: C, mensagem: string, ...valores: ArgumentoDeValores<C>];
}[CodigoErroCalculo];

export class ErroDeCalculo extends Error {
  readonly detalhe: ErroCalculado;

  constructor(...argumentos: ArgumentosDoErro) {
    const [codigo, mensagem, valores] = argumentos;
    super(mensagem);
    this.name = "ErroDeCalculo";
    // `ArgumentosDoErro` garante o par código/valores; o compilador não leva a
    // correlação da tupla para o objeto.
    this.detalhe = { codigo, mensagem, valores: valores ?? {} } as ErroCalculado;
  }

  get codigo(): CodigoErroCalculo {
    return this.detalhe.codigo;
  }
}

/** Acumulador de avisos passado a cada parte do cálculo. */
export interface Contexto {
  avisos: Aviso[];
}
