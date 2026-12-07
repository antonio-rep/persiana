import type { Manifold } from "manifold-3d";

/** Malha indexada, pronta para transferir entre worker e página. */
export interface MalhaIndexada {
  /** 3 números por vértice */
  posicoes: Float32Array;
  /** 3 índices por triângulo */
  indices: Uint32Array;
}

/** Copia a malha do sólido para fora do WASM (o resultado sobrevive ao `delete()`). */
export function extrairMalha(solido: Manifold): MalhaIndexada {
  const malha = solido.getMesh();
  const passo = malha.numProp;
  if (passo < 3) {
    throw new Error("malha sem coordenadas de posição");
  }
  const origem = malha.vertProperties;
  const vertices = origem.length / passo;
  const posicoes = new Float32Array(vertices * 3);
  for (let v = 0; v < vertices; v++) {
    posicoes[v * 3] = origem[v * passo]!;
    posicoes[v * 3 + 1] = origem[v * passo + 1]!;
    posicoes[v * 3 + 2] = origem[v * passo + 2]!;
  }
  // slice(): cópia própria, independente da memória do WASM.
  return { posicoes, indices: malha.triVerts.slice() };
}

/** Confere que todo índice aponta para um vértice existente. */
export function malhaValida(m: MalhaIndexada): boolean {
  if (m.posicoes.length % 3 !== 0 || m.indices.length % 3 !== 0) {
    return false;
  }
  const vertices = m.posicoes.length / 3;
  for (const i of m.indices) {
    if (i >= vertices) return false;
  }
  for (const p of m.posicoes) {
    if (!Number.isFinite(p)) return false;
  }
  return true;
}

/** Desfaz a indexação: 9 números por triângulo, como no STL. */
export function emTriangulos(m: MalhaIndexada): Float32Array {
  if (!malhaValida(m)) {
    throw new Error("malha inválida");
  }
  const saida = new Float32Array(m.indices.length * 3);
  for (let k = 0; k < m.indices.length; k++) {
    const v = m.indices[k]! * 3;
    saida[k * 3] = m.posicoes[v]!;
    saida[k * 3 + 1] = m.posicoes[v + 1]!;
    saida[k * 3 + 2] = m.posicoes[v + 2]!;
  }
  return saida;
}
