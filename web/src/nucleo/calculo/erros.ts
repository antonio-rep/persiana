/**
 * Erros e avisos do cálculo. No gerar.py, `erro()` imprime e encerra o
 * programa e `aviso()` imprime e acumula; aqui o erro vira exceção interna,
 * capturada por `calcular()`, e os avisos vão para uma lista.
 */

/** Um código por verificação do `calcular()` do gerar.py. Cresce a cada parte portada. */
export type CodigoErroCalculo =
  | "lmax_maior_que_mesa"
  | "casca_do_forro_grossa"
  | "pino_grosso_para_ponteira";

export class ErroDeCalculo extends Error {
  readonly codigo: CodigoErroCalculo;

  constructor(codigo: CodigoErroCalculo, mensagem: string) {
    super(mensagem);
    this.name = "ErroDeCalculo";
    this.codigo = codigo;
  }
}

export interface Aviso {
  codigo: string;
  mensagem: string;
}

/** Acumulador de avisos passado a cada parte do cálculo. */
export interface Contexto {
  avisos: Aviso[];
}

/** Equivale a `math.radians` do Python: multiplica por pi/180. */
export function radianos(graus: number): number {
  return graus * (Math.PI / 180);
}
