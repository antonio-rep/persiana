import { malhaValida } from "../geometria/malha";
import type { MalhaIndexada } from "../geometria/malha";

const CABECALHO = 80;
const BYTES_POR_TRIANGULO = 50;
/** Mesmo texto que o gerar.py grava no cabeçalho. */
const MARCA = "persiana-3d";

export interface OpcoesStl {
  /**
   * Desloca a peça para ficar centrada em X e Y e apoiada em Z = 0, como o
   * gerar.py faz: o fatiador abre a peça já pousada no meio da mesa.
   * Padrão: true.
   */
  pousarNaMesa?: boolean;
}

/** Tamanho em bytes do STL binário de uma malha com esse número de triângulos. */
export function tamanhoStl(triangulos: number): number {
  return CABECALHO + 4 + triangulos * BYTES_POR_TRIANGULO;
}

/**
 * Grava a malha em STL binário (little-endian): 80 bytes de cabeçalho, número
 * de triângulos em uint32 e, por triângulo, normal + 3 vértices em float32 e
 * 2 bytes de atributo zerados.
 */
export function gravarStlBinario(
  malha: MalhaIndexada,
  opcoes: OpcoesStl = {},
): Uint8Array<ArrayBuffer> {
  if (!malhaValida(malha)) {
    throw new Error("malha inválida: STL não gravado");
  }
  const triangulos = malha.indices.length / 3;
  if (triangulos === 0) {
    throw new Error("malha sem triângulos: STL não gravado");
  }
  const { posicoes, indices } = malha;

  let dx = 0;
  let dy = 0;
  let dz = 0;
  if (opcoes.pousarNaMesa ?? true) {
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity;
    // Só vértices usados por algum triângulo entram na conta.
    for (const i of indices) {
      const x = posicoes[i * 3]!;
      const y = posicoes[i * 3 + 1]!;
      const z = posicoes[i * 3 + 2]!;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
    }
    dx = (minX + maxX) / 2;
    dy = (minY + maxY) / 2;
    dz = minZ;
  }

  const bytes = new Uint8Array(tamanhoStl(triangulos));
  bytes.fill(0x20, 0, CABECALHO);
  for (let i = 0; i < MARCA.length; i++) {
    bytes[i] = MARCA.charCodeAt(i);
  }
  const vista = new DataView(bytes.buffer);
  vista.setUint32(CABECALHO, triangulos, true);

  const p = new Float64Array(9);
  for (let t = 0; t < triangulos; t++) {
    for (let k = 0; k < 3; k++) {
      const v = indices[t * 3 + k]! * 3;
      // Arredonda para float32 antes de calcular a normal: ela fica coerente
      // com os vértices que realmente vão para o arquivo.
      p[k * 3] = Math.fround(posicoes[v]! - dx);
      p[k * 3 + 1] = Math.fround(posicoes[v + 1]! - dy);
      p[k * 3 + 2] = Math.fround(posicoes[v + 2]! - dz);
    }
    const ux = p[3]! - p[0]!, uy = p[4]! - p[1]!, uz = p[5]! - p[2]!;
    const vx = p[6]! - p[0]!, vy = p[7]! - p[1]!, vz = p[8]! - p[2]!;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const comprimento = Math.hypot(nx, ny, nz);
    if (comprimento > 0) {
      nx /= comprimento;
      ny /= comprimento;
      nz /= comprimento;
    } else {
      // Triângulo degenerado: normal nula, o fatiador recalcula.
      nx = ny = nz = 0;
    }
    const base = CABECALHO + 4 + t * BYTES_POR_TRIANGULO;
    vista.setFloat32(base, nx, true);
    vista.setFloat32(base + 4, ny, true);
    vista.setFloat32(base + 8, nz, true);
    for (let k = 0; k < 9; k++) {
      vista.setFloat32(base + 12 + k * 4, p[k]!, true);
    }
    // 2 bytes de atributo já estão em zero.
  }
  return bytes;
}
