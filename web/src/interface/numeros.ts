/**
 * Números como a página mostra: arredondados como no gerar.py (`fixo`,
 * `geral`: valor exato, empate para o par) e com vírgula decimal. Ver D35.
 */
import { fixo, geral } from "../nucleo/calculo/python";

/** `valor` com `casas` decimais e vírgula. */
export function numero(valor: number, casas: number): string {
  return fixo(valor, casas).replace(".", ",");
}

/** `valor` com até 6 algarismos significativos, sem zeros à direita, e vírgula. */
export function numeroCurto(valor: number): string {
  return geral(valor).replace(".", ",");
}

/** "R$ 240,00". Sem separador de milhar. */
export function reais(valor: number): string {
  return `R$ ${numero(valor, 2)}`;
}

/** "1 caixa", "2 caixas". */
export function contar(quantos: number, singular: string, plural: string): string {
  return `${quantos} ${quantos === 1 ? singular : plural}`;
}
