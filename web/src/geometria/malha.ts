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

/**
 * Solda vértices na mesma posição (já em 32 bits, como vão para o STL) e tira
 * o que isso revela de degenerado:
 * - triângulo com dois vértices iguais;
 * - "aba": dois triângulos com os mesmos três vértices e sentidos opostos,
 *   que não encerram volume. O Manifold deixa uma quando o canto de um sólido
 *   cai exatamente sobre uma aresta da triangulação de uma face plana de
 *   outro (visto na tampa da ponta da travessa). A malha dele é fechada pelos
 *   índices, mas por posição a aresta fica com quatro faces, e é por posição
 *   que o STL e o fatiador enxergam.
 *
 * Não muda a forma. O resultado deve ser conferido com `malhaFechada`.
 */
export function limparMalha(m: MalhaIndexada): MalhaIndexada {
  if (!malhaValida(m)) {
    throw new Error("malha inválida");
  }
  const novoDe = new Uint32Array(m.posicoes.length / 3);
  const porPosicao = new Map<string, number>();
  const posicoes: number[] = [];
  for (let v = 0; v < novoDe.length; v++) {
    // `+ 0`: zero negativo e zero são a mesma posição.
    const x = m.posicoes[v * 3]! + 0;
    const y = m.posicoes[v * 3 + 1]! + 0;
    const z = m.posicoes[v * 3 + 2]! + 0;
    const chave = `${x},${y},${z}`;
    let novo = porPosicao.get(chave);
    if (novo === undefined) {
      novo = porPosicao.size;
      porPosicao.set(chave, novo);
      posicoes.push(x, y, z);
    }
    novoDe[v] = novo;
  }

  // Triângulos soldados, sem os que ficaram com vértice repetido.
  const tri: [number, number, number][] = [];
  for (let t = 0; t + 2 < m.indices.length; t += 3) {
    const a = novoDe[m.indices[t]!]!;
    const b = novoDe[m.indices[t + 1]!]!;
    const c = novoDe[m.indices[t + 2]!]!;
    if (a !== b && b !== c && c !== a) tri.push([a, b, c]);
  }

  // Abas: mesmo trio de vértices, um em cada sentido. Saem aos pares.
  const sentido = (a: number, b: number, c: number): { chave: string; par: boolean } => {
    const menor = Math.min(a, b, c);
    // Roda o triângulo até começar pelo menor índice; sobra uma de duas ordens.
    const [, p, q] = a === menor ? [a, b, c] : b === menor ? [b, c, a] : [c, a, b];
    return p < q ? { chave: `${menor},${p},${q}`, par: true } : { chave: `${menor},${q},${p}`, par: false };
  };
  const porTrio = new Map<string, { pares: number[]; impares: number[] }>();
  tri.forEach(([a, b, c], i) => {
    const { chave, par } = sentido(a, b, c);
    let grupo = porTrio.get(chave);
    if (grupo === undefined) {
      grupo = { pares: [], impares: [] };
      porTrio.set(chave, grupo);
    }
    (par ? grupo.pares : grupo.impares).push(i);
  });
  const fora = new Set<number>();
  for (const { pares, impares } of porTrio.values()) {
    const n = Math.min(pares.length, impares.length);
    for (let k = 0; k < n; k++) {
      fora.add(pares[k]!);
      fora.add(impares[k]!);
    }
  }

  const indices = new Uint32Array((tri.length - fora.size) * 3);
  let k = 0;
  tri.forEach((t, i) => {
    if (fora.has(i)) return;
    indices[k++] = t[0];
    indices[k++] = t[1];
    indices[k++] = t[2];
  });
  return { posicoes: new Float32Array(posicoes), indices };
}

/**
 * Malha fechada e orientada: cada aresta aparece exatamente uma vez em cada
 * sentido. Supõe vértices já soldados (`limparMalha`).
 */
export function malhaFechada(m: MalhaIndexada): boolean {
  if (!malhaValida(m) || m.indices.length === 0) return false;
  const vertices = m.posicoes.length / 3;
  const usos = new Map<number, number>();
  for (let t = 0; t + 2 < m.indices.length; t += 3) {
    for (let j = 0; j < 3; j++) {
      const a = m.indices[t + j]!;
      const b = m.indices[t + ((j + 1) % 3)]!;
      if (a === b) return false;
      const chave = a * vertices + b;
      if (usos.has(chave)) return false; // mesma aresta duas vezes no mesmo sentido
      usos.set(chave, 1);
    }
  }
  for (const chave of usos.keys()) {
    const a = Math.floor(chave / vertices);
    const b = chave % vertices;
    if (!usos.has(b * vertices + a)) return false;
  }
  return true;
}

/**
 * Malha de um sólido pronta para mostrar e gravar em STL: copiada para fora
 * do WASM, limpa e conferida. Lança se não fechar.
 */
export function malhaParaImprimir(solido: Manifold): MalhaIndexada {
  const malha = limparMalha(extrairMalha(solido));
  if (!malhaFechada(malha)) {
    throw new Error("a malha da peça não fechou");
  }
  return malha;
}

/** Área da superfície, mm²: soma das áreas dos triângulos. */
export function areaDaMalhaIndexada(malha: MalhaIndexada): number {
  const { posicoes, indices } = malha;
  let dobro = 0;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = indices[i]! * 3;
    const b = indices[i + 1]! * 3;
    const c = indices[i + 2]! * 3;
    const ux = posicoes[b]! - posicoes[a]!;
    const uy = posicoes[b + 1]! - posicoes[a + 1]!;
    const uz = posicoes[b + 2]! - posicoes[a + 2]!;
    const vx = posicoes[c]! - posicoes[a]!;
    const vy = posicoes[c + 1]! - posicoes[a + 1]!;
    const vz = posicoes[c + 2]! - posicoes[a + 2]!;
    dobro += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
  }
  return dobro / 2;
}
