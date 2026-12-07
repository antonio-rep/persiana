import type { Manifold, ManifoldToplevel } from "manifold-3d";

/** Lados dos sólidos de revolução. Igual ao SEGMENTOS do gerar.py. */
export const SEGMENTOS = 48;

interface Liberavel {
  delete(): void;
}

/**
 * Dono dos objetos criados no WASM durante a construção de uma peça.
 * Objetos do Manifold não são coletados pelo JavaScript: tudo que é criado
 * passa por `guardar` e é liberado no fim de `construir`, menos o resultado.
 */
export class Escopo {
  private readonly itens: Liberavel[] = [];

  guardar<T extends Liberavel>(item: T): T {
    this.itens.push(item);
    return item;
  }

  liberar(exceto?: Liberavel): void {
    // Libera tudo mesmo que um delete() falhe; relança a primeira falha.
    let falha: unknown;
    let houveFalha = false;
    for (const item of this.itens.splice(0)) {
      if (item === exceto) continue;
      try {
        item.delete();
      } catch (erro) {
        if (!houveFalha) {
          falha = erro;
          houveFalha = true;
        }
      }
    }
    if (houveFalha) throw falha;
  }
}

/**
 * Executa `fn` e libera todos os intermediários, inclusive se `fn` lançar.
 * O chamador passa a ser dono do sólido devolvido e deve chamar `delete()`.
 */
export function construir(fn: (e: Escopo) => Manifold): Manifold {
  const escopo = new Escopo();
  let resultado: Manifold | undefined;
  try {
    resultado = fn(escopo);
    const estado = resultado.status();
    if (estado !== "NoError") {
      throw new Error(`Manifold devolveu estado ${estado}`);
    }
    return resultado;
  } catch (erro) {
    resultado = undefined;
    throw erro;
  } finally {
    escopo.liberar(resultado);
  }
}

function exigirFinito(nome: string, valores: readonly number[]): void {
  for (const v of valores) {
    if (!Number.isFinite(v)) {
      throw new Error(`${nome}: medida inválida (${v})`);
    }
  }
}

/** Paralelepípedo entre os cantos (x0, y0, z0) e (x1, y1, z1). */
export function caixa(
  m: ManifoldToplevel,
  e: Escopo,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
): Manifold {
  exigirFinito("caixa", [x0, x1, y0, y1, z0, z1]);
  if (!(x1 > x0 && y1 > y0 && z1 > z0)) {
    throw new Error("caixa: cada medida final deve ser maior que a inicial");
  }
  const cubo = e.guardar(m.Manifold.cube([x1 - x0, y1 - y0, z1 - z0]));
  return e.guardar(cubo.translate([x0, y0, z0]));
}

/**
 * Sólido de revolução em torno de Z a partir de pares [diâmetro, z] com z
 * crescente. Equivale ao `torneado` do gerar.py: um polígono regular de
 * `lados` vértices em cada altura, primeiro vértice sobre +X.
 */
export function torneado(
  m: ManifoldToplevel,
  e: Escopo,
  perfil: readonly (readonly [number, number])[],
  lados: number = SEGMENTOS,
): Manifold {
  if (perfil.length < 2) {
    throw new Error("torneado: perfil precisa de pelo menos 2 pontos");
  }
  if (!Number.isInteger(lados) || lados < 3) {
    throw new Error("torneado: lados deve ser inteiro >= 3");
  }
  let zAnterior = -Infinity;
  for (const [d, z] of perfil) {
    exigirFinito("torneado", [d, z]);
    if (d <= 0) throw new Error("torneado: diâmetro deve ser positivo");
    if (z <= zAnterior) throw new Error("torneado: z deve ser crescente");
    zAnterior = z;
  }
  const primeiro = perfil[0]!;
  const ultimo = perfil[perfil.length - 1]!;
  // Meio perfil no plano (raio, z), sentido anti-horário: sai do eixo na
  // base, sobe pelo lado de fora, volta ao eixo no topo.
  const contorno: [number, number][] = [[0, primeiro[1]]];
  for (const [d, z] of perfil) {
    contorno.push([d / 2, z]);
  }
  contorno.push([0, ultimo[1]]);
  return e.guardar(m.Manifold.revolve([contorno], lados));
}

export function unir(e: Escopo, base: Manifold, outro: Manifold): Manifold {
  return e.guardar(base.add(outro));
}

export function cortar(e: Escopo, base: Manifold, ferramenta: Manifold): Manifold {
  return e.guardar(base.subtract(ferramenta));
}
