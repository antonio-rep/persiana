import { calcularBase } from "./calculo/base";
import type { GBase } from "./calculo/base";
import { ErroDeCalculo } from "./calculo/erros";
import type { Aviso, CodigoErroCalculo, Contexto } from "./calculo/erros";
import type { Config } from "./config";

/**
 * Geometria derivada da configuração: o `g` do gerar.py. Cresce a cada parte
 * de `calcular()` portada (hoje: parte 1 de 4).
 */
export type Geometria = GBase;

export type ResultadoCalculo =
  | { ok: true; g: Geometria; avisos: Aviso[] }
  | {
      ok: false;
      erro: { codigo: CodigoErroCalculo; mensagem: string };
      /** Avisos emitidos antes do erro, como no gerar.py. */
      avisos: Aviso[];
    };

/**
 * Deriva a geometria a partir de uma configuração já validada
 * (`validarConfig`). Como no gerar.py, para na primeira incoerência entre
 * campos; aqui ela volta em `erro`, sem exceção para quem chama.
 */
export function calcular(c: Config): ResultadoCalculo {
  const contexto: Contexto = { avisos: [] };
  try {
    const g: Geometria = calcularBase(c);
    return { ok: true, g, avisos: contexto.avisos };
  } catch (erro) {
    if (erro instanceof ErroDeCalculo) {
      return {
        ok: false,
        erro: { codigo: erro.codigo, mensagem: erro.message },
        avisos: contexto.avisos,
      };
    }
    throw erro;
  }
}
