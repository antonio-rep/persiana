import { calcularAltura } from "./calculo/altura";
import type { GAltura } from "./calculo/altura";
import { calcularCompra } from "./calculo/compra";
import type { GCompra } from "./calculo/compra";
import { calcularBase } from "./calculo/base";
import type { GBase } from "./calculo/base";
import { ErroDeCalculo } from "./calculo/erros";
import type { Aviso, CodigoErroCalculo, Contexto } from "./calculo/erros";
import { calcularEstimativas } from "./calculo/estimativas";
import type { GEstimativas } from "./calculo/estimativas";
import { calcularGuia } from "./calculo/guia";
import type { GGuia } from "./calculo/guia";
import { calcularLargura } from "./calculo/largura";
import type { GLargura } from "./calculo/largura";
import { calcularSegmentos } from "./calculo/segmentos";
import type { GSegmentos } from "./calculo/segmentos";
import { calcularTravessa } from "./calculo/travessa";
import type { GTravessa } from "./calculo/travessa";
import type { Config } from "./config";

/**
 * Geometria derivada da configuração: o `g` do gerar.py. Tem os mesmos 159 campos,
 * com os mesmos nomes; cada parte de `calcular()` contribui com um bloco.
 */
export type Geometria = GBase &
  GGuia &
  GTravessa &
  GLargura &
  GAltura &
  GSegmentos &
  GCompra &
  GEstimativas;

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
    const comTravessa = { ...comGuia, ...calcularTravessa(c, comGuia) };
    const comLargura = { ...comTravessa, ...calcularLargura(comTravessa) };
    const comAltura = { ...comLargura, ...calcularAltura(c, comLargura) };
    const comSegmentos = { ...comAltura, ...calcularSegmentos(comAltura) };
    const comCompra = { ...comSegmentos, ...calcularCompra(comSegmentos) };
    const g: Geometria = { ...comCompra, ...calcularEstimativas(comCompra, contexto) };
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
