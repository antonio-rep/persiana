/**
 * Leitura e medição de STL binário. Usado para comparar as peças geradas com
 * os arquivos de referência do gerador em Blender.
 */

export interface MalhaStl {
  triangulos: number;
  /** 9 números por triângulo: x, y, z de cada um dos 3 vértices */
  posicoes: Float32Array;
}

export interface Caixa {
  min: [number, number, number];
  max: [number, number, number];
}

const CABECALHO = 80;
const BYTES_POR_TRIANGULO = 50;
/** Teto de segurança: arquivo dizendo ter mais que isso é recusado antes de alocar. */
const MAX_TRIANGULOS = 5_000_000;

export function lerStlBinario(bytes: Uint8Array): MalhaStl {
  if (bytes.byteLength < CABECALHO + 4) {
    throw new Error("STL binário curto demais");
  }
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const triangulos = vista.getUint32(CABECALHO, true);
  if (triangulos > MAX_TRIANGULOS) {
    throw new Error(`STL declara ${triangulos} triângulos, acima do limite`);
  }
  const esperado = CABECALHO + 4 + triangulos * BYTES_POR_TRIANGULO;
  if (bytes.byteLength !== esperado) {
    throw new Error(
      `STL com ${bytes.byteLength} bytes; o cabeçalho pede ${esperado}`,
    );
  }
  const posicoes = new Float32Array(triangulos * 9);
  for (let t = 0; t < triangulos; t++) {
    // 12 bytes de normal, 36 de vértices, 2 de atributo
    const base = CABECALHO + 4 + t * BYTES_POR_TRIANGULO + 12;
    for (let k = 0; k < 9; k++) {
      const valor = vista.getFloat32(base + k * 4, true);
      if (!Number.isFinite(valor)) {
        throw new Error(`STL com coordenada inválida no triângulo ${t}`);
      }
      posicoes[t * 9 + k] = valor;
    }
  }
  return { triangulos, posicoes };
}

/** Volume pelo teorema da divergência (soma de tetraedros com sinal). */
export function volumeDaMalha(posicoes: ArrayLike<number>): number {
  let seis = 0;
  for (let i = 0; i + 8 < posicoes.length; i += 9) {
    const ax = posicoes[i]!, ay = posicoes[i + 1]!, az = posicoes[i + 2]!;
    const bx = posicoes[i + 3]!, by = posicoes[i + 4]!, bz = posicoes[i + 5]!;
    const cx = posicoes[i + 6]!, cy = posicoes[i + 7]!, cz = posicoes[i + 8]!;
    seis +=
      ax * (by * cz - bz * cy) -
      ay * (bx * cz - bz * cx) +
      az * (bx * cy - by * cx);
  }
  return Math.abs(seis) / 6;
}

export function areaDaMalha(posicoes: ArrayLike<number>): number {
  let dobro = 0;
  for (let i = 0; i + 8 < posicoes.length; i += 9) {
    const ux = posicoes[i + 3]! - posicoes[i]!;
    const uy = posicoes[i + 4]! - posicoes[i + 1]!;
    const uz = posicoes[i + 5]! - posicoes[i + 2]!;
    const vx = posicoes[i + 6]! - posicoes[i]!;
    const vy = posicoes[i + 7]! - posicoes[i + 1]!;
    const vz = posicoes[i + 8]! - posicoes[i + 2]!;
    dobro += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
  }
  return dobro / 2;
}

export function caixaDaMalha(posicoes: ArrayLike<number>): Caixa {
  if (posicoes.length < 3) {
    throw new Error("malha vazia");
  }
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 2 < posicoes.length; i += 3) {
    for (let e = 0; e < 3; e++) {
      const v = posicoes[i + e]!;
      if (v < min[e]!) min[e] = v;
      if (v > max[e]!) max[e] = v;
    }
  }
  return { min, max };
}

/**
 * Conta arestas que não pertencem a exatamente 2 triângulos, unindo vértices
 * pela posição (STL não guarda índices). 0 = malha fechada.
 */
export function arestasAbertas(posicoes: ArrayLike<number>): number {
  const indices = new Map<string, number>();
  const idDe = (i: number): number => {
    const chave = `${posicoes[i]},${posicoes[i + 1]},${posicoes[i + 2]}`;
    let id = indices.get(chave);
    if (id === undefined) {
      id = indices.size;
      indices.set(chave, id);
    }
    return id;
  };
  const usos = new Map<string, number>();
  for (let i = 0; i + 8 < posicoes.length; i += 9) {
    const v = [idDe(i), idDe(i + 3), idDe(i + 6)];
    for (let k = 0; k < 3; k++) {
      const a = v[k]!;
      const b = v[(k + 1) % 3]!;
      const chave = a < b ? `${a}-${b}` : `${b}-${a}`;
      usos.set(chave, (usos.get(chave) ?? 0) + 1);
    }
  }
  let abertas = 0;
  for (const n of usos.values()) {
    if (n !== 2) abertas++;
  }
  return abertas;
}
