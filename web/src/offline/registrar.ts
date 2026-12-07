/**
 * Registro do service worker que deixa a página abrir sem internet. Ver D61.
 *
 * Só no build: no servidor de desenvolvimento não existe `sw.js`. Falha de
 * registro não é erro da página; ela só segue dependendo da rede.
 */

/** Relativo à página: o escopo é a pasta da aplicação, na raiz ou em subpasta. */
export const ENDERECO_DO_SERVICE_WORKER = "./sw.js";

/** O pedaço de `navigator.serviceWorker` que o registro usa. */
export interface RegistroDeServiceWorker {
  register(endereco: string, opcoes: { updateViaCache: "none" }): Promise<unknown>;
}

export type ResultadoDoRegistro = "registrado" | "fora_do_build" | "sem_suporte" | "falhou";

/**
 * `updateViaCache: "none"`: o navegador sempre confere na rede se o `sw.js`
 * mudou, sem passar pelo cache HTTP.
 */
export async function registrarServiceWorker(
  noBuild: boolean,
  registro: RegistroDeServiceWorker | undefined,
): Promise<ResultadoDoRegistro> {
  if (!noBuild) return "fora_do_build";
  if (registro === undefined) return "sem_suporte";
  try {
    await registro.register(ENDERECO_DO_SERVICE_WORKER, { updateViaCache: "none" });
    return "registrado";
  } catch {
    return "falhou";
  }
}
