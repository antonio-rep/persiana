/** Versão do formato do arquivo de projeto salvo pela aplicação. */
export const VERSAO_ESQUEMA = 1;

/** Diz se um arquivo de projeto com essa versão pode ser aberto. */
export function esquemaSuportado(versao: unknown): boolean {
  return typeof versao === "number" && Number.isInteger(versao) && versao >= 1 && versao <= VERSAO_ESQUEMA;
}
