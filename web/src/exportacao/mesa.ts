import { caixaDaMalha } from "../geometria/stl-leitura";

/** Faixa da borda da mesa que o `gerar.py` não usa, em mm: vale em X e Y, não na altura. */
export const MARGEM_DA_MESA = 10;

/** Caixa envolvente da peça na posição de impressão, mm: [x, y, z]. */
export type TamanhoNaMesa = readonly [number, number, number];

export interface VerificacaoDeMesa {
  cabe: boolean;
  tamanho: TamanhoNaMesa;
}

/**
 * Tamanho da peça como ela vai para o STL. Transladar não muda o tamanho, então
 * vale antes ou depois de pousar a peça na mesa.
 */
export function tamanhoNaMesa(posicoes: ArrayLike<number>): TamanhoNaMesa {
  const { min, max } = caixaDaMalha(posicoes);
  return [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
}

/**
 * A regra do `exportar` do gerar.py: não cabe se `max(x, y) > mesa - 10` ou
 * `z > mesa`. Mesa quadrada de lado `mesa`; a peça não é girada (D56).
 * Medida que não é número finito e positivo não cabe.
 */
export function cabeNaMesa(tamanho: TamanhoNaMesa, mesa: number): boolean {
  if (!Number.isFinite(mesa) || mesa <= 0) {
    throw new Error("lado da mesa deve ser um número positivo");
  }
  if (!tamanho.every((v) => Number.isFinite(v) && v > 0)) return false;
  const [x, y, z] = tamanho;
  return !(Math.max(x, y) > mesa - MARGEM_DA_MESA || z > mesa);
}

/** Mede a malha e aplica a regra; lança se a malha estiver vazia. */
export function verificarMesa(posicoes: ArrayLike<number>, mesa: number): VerificacaoDeMesa {
  const tamanho = tamanhoNaMesa(posicoes);
  return { cabe: cabeNaMesa(tamanho, mesa), tamanho };
}
