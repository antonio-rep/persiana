import Module from "manifold-3d";
import type { ManifoldToplevel } from "manifold-3d";

let carregamento: Promise<ManifoldToplevel> | undefined;
let urlUsada: string | undefined;

/**
 * Carrega o Manifold uma única vez por contexto (página, worker ou processo Node).
 *
 * `urlWasm`: endereço do `manifold.wasm`. No navegador é obrigatório passar o
 * endereço emitido pelo build (mesma origem), para o módulo nunca buscar o
 * arquivo em outro lugar. Em Node pode ser omitido: o próprio pacote lê o
 * arquivo ao lado do `manifold.js`.
 */
export function carregarManifold(urlWasm?: string): Promise<ManifoldToplevel> {
  if (carregamento !== undefined) {
    if (urlWasm !== urlUsada) {
      return Promise.reject(
        new Error("Manifold já carregado com outro endereço de WASM"),
      );
    }
    return carregamento;
  }
  urlUsada = urlWasm;
  const iniciar =
    urlWasm === undefined ? Module() : Module({ locateFile: () => urlWasm });
  carregamento = iniciar.then(
    (modulo) => {
      modulo.setup();
      return modulo;
    },
    (erro: unknown) => {
      // Falha não fica em cache: a próxima chamada tenta de novo.
      carregamento = undefined;
      urlUsada = undefined;
      throw erro;
    },
  );
  return carregamento;
}
