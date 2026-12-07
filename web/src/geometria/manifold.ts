import Module from "manifold-3d";
import type { ManifoldToplevel } from "manifold-3d";
import { PROVA_FURO, PROVA_LADO } from "./manifold-prova";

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

export interface ResultadoProva {
  /** mm³ */
  volume: number;
  triangulos: number;
  /** 0 = sem furo passante; 1 por furo passante; -1 por cavidade interna fechada */
  genero: number;
}

/**
 * Sólido de prova da fase 0: exercita criação, booleana e medição, e libera
 * toda a memória que alocou no WASM (objetos do Manifold não são coletados
 * pelo coletor de lixo do JavaScript).
 */
export function solidoDeProva(m: ManifoldToplevel): ResultadoProva {
  const cubo = m.Manifold.cube(PROVA_LADO, true);
  try {
    const furo = m.Manifold.cube(PROVA_FURO, true);
    try {
      const peca = cubo.subtract(furo);
      try {
        const estado = peca.status();
        if (estado !== "NoError") {
          throw new Error(`Manifold devolveu estado ${estado}`);
        }
        return {
          volume: peca.volume(),
          triangulos: peca.numTri(),
          genero: peca.genus(),
        };
      } finally {
        peca.delete();
      }
    } finally {
      furo.delete();
    }
  } finally {
    cubo.delete();
  }
}
