import { calcularBase } from "./calculo/base";
import type { GBase } from "./calculo/base";
import { ErroDeCalculo } from "./calculo/erros";
import type { Aviso, CodigoErroCalculo, Contexto } from "./calculo/erros";
import { calcularGuia } from "./calculo/guia";
import type { GGuia } from "./calculo/guia";
import { calcularTravessa } from "./calculo/travessa";
import type { GTravessa } from "./calculo/travessa";
import type { Config } from "./config";

/**
 * Geometria derivada da configuração: o `g` do gerar.py. Cresce a cada parte
 * de `calcular()` portada (hoje: partes 1 e 2 de 4).
 */
export type Geometria = GBase & GGuia & GTravessa;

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
    // Cada parte só usa a configuração e o que as anteriores calcularam,
    // na mesma ordem do gerar.py: o primeiro erro encontrado é o mesmo.
    const base = calcularBase(c);
    const comGuia = { ...base, ...calcularGuia(c, base, contexto) };
    const g: Geometria = { ...comGuia, ...calcularTravessa(c, comGuia) };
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
