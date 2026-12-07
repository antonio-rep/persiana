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

export type Vetor3 = readonly [number, number, number];
export type Ponto2 = readonly [number, number];

/**
 * Referencial do `prisma`: o ponto (u, v) do contorno, na distância d, fica em
 * `origem + eu*u + ev*v + ew*d`. Mesmos nomes e mesmos padrões do gerar.py.
 */
export interface Referencial {
  readonly origem?: Vetor3;
  readonly eu?: Vetor3;
  readonly ev?: Vetor3;
  readonly ew?: Vetor3;
}

/** Perfil no plano YZ extrudado ao longo de X. Igual ao EIXO_X do gerar.py. */
export const EIXO_X: Referencial = { eu: [0, 1, 0], ev: [0, 0, 1], ew: [1, 0, 0] };

/** Área com sinal do contorno: positiva no sentido anti-horário. */
function areaComSinal(pts: readonly Ponto2[]): number {
  let soma = 0;
  for (let i = 0; i < pts.length; i++) {
    const [u0, v0] = pts[i]!;
    const [u1, v1] = pts[(i + 1) % pts.length]!;
    soma += u0 * v1 - u1 * v0;
  }
  return soma / 2;
}

/** Lado de `c` em relação à reta de `a` para `b`: > 0 à esquerda, < 0 à direita, 0 sobre ela. */
function lado(a: Ponto2, b: Ponto2, c: Ponto2): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

/** `c` está no trecho de `a` a `b`, sabendo que os três estão alinhados. */
function noTrecho(a: Ponto2, b: Ponto2, c: Ponto2): boolean {
  return (
    c[0] >= Math.min(a[0], b[0]) &&
    c[0] <= Math.max(a[0], b[0]) &&
    c[1] >= Math.min(a[1], b[1]) &&
    c[1] <= Math.max(a[1], b[1])
  );
}

/** Os trechos `ab` e `cd` se tocam ou se cruzam. */
function trechosSeTocam(a: Ponto2, b: Ponto2, c: Ponto2, d: Ponto2): boolean {
  const d1 = lado(c, d, a);
  const d2 = lado(c, d, b);
  const d3 = lado(a, b, c);
  const d4 = lado(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }
  return (
    (d1 === 0 && noTrecho(c, d, a)) ||
    (d2 === 0 && noTrecho(c, d, b)) ||
    (d3 === 0 && noTrecho(a, b, c)) ||
    (d4 === 0 && noTrecho(a, b, d))
  );
}

/**
 * Contorno simples: sem ponto repetido em seguida e sem lados que se toquem
 * fora do vértice comum. Contornos têm dezenas de pontos; a conta é direta.
 */
function contornoSimples(pts: readonly Ponto2[]): boolean {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % n]!;
    if (a[0] === b[0] && a[1] === b[1]) return false;
    for (let j = i + 1; j < n; j++) {
      // Lados vizinhos partilham um vértice; os demais não podem se tocar.
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      if (trechosSeTocam(a, b, pts[j]!, pts[(j + 1) % n]!)) return false;
    }
  }
  return true;
}

/**
 * Extruda o contorno `pts` (coordenadas u, v) de `d0` a `d1` ao longo de w.
 * Equivale ao `prisma` do gerar.py. O contorno pode vir em qualquer sentido
 * (o Blender recalcula as normais; aqui ele é posto no sentido anti-horário),
 * deve ser simples (sem cruzar a si mesmo) e ter área.
 */
export function prisma(
  m: ManifoldToplevel,
  e: Escopo,
  pts: readonly Ponto2[],
  d0: number,
  d1: number,
  referencial: Referencial = {},
): Manifold {
  if (pts.length < 3) {
    throw new Error("prisma: contorno precisa de pelo menos 3 pontos");
  }
  for (const [u, v] of pts) exigirFinito("prisma", [u, v]);
  exigirFinito("prisma", [d0, d1]);
  if (d0 === d1) {
    throw new Error("prisma: d0 e d1 não podem ser iguais");
  }
  const origem = referencial.origem ?? [0, 0, 0];
  const eu = referencial.eu ?? [1, 0, 0];
  const ev = referencial.ev ?? [0, 1, 0];
  const ew = referencial.ew ?? [0, 0, 1];
  exigirFinito("prisma", [...origem, ...eu, ...ev, ...ew]);
  const determinante =
    eu[0] * (ev[1] * ew[2] - ev[2] * ew[1]) -
    eu[1] * (ev[0] * ew[2] - ev[2] * ew[0]) +
    eu[2] * (ev[0] * ew[1] - ev[1] * ew[0]);
  if (!(Math.abs(determinante) > 1e-12)) {
    throw new Error("prisma: os vetores do referencial não podem ficar no mesmo plano");
  }
  if (!contornoSimples(pts)) {
    throw new Error("prisma: contorno com ponto repetido ou lados que se cruzam");
  }
  const area = areaComSinal(pts);
  if (!(Math.abs(area) > 1e-12)) {
    throw new Error("prisma: contorno sem área");
  }
  // Regra de preenchimento positiva: contorno horário daria sólido vazio.
  const contorno: [number, number][] = pts.map(([u, v]) => [u, v]);
  if (area < 0) contorno.reverse();
  const base = Math.min(d0, d1);
  const altura = Math.abs(d1 - d0);
  const extrudado = e.guardar(m.Manifold.extrude([contorno], altura));
  // Colunas eu, ev, ew; a translação leva a base a `origem + ew*base`.
  const solido = e.guardar(
    extrudado.transform([
      eu[0], eu[1], eu[2], 0,
      ev[0], ev[1], ev[2], 0,
      ew[0], ew[1], ew[2], 0,
      origem[0] + ew[0] * base, origem[1] + ew[1] * base, origem[2] + ew[2] * base, 1,
    ]),
  );
  if (solido.isEmpty()) {
    throw new Error("prisma: o contorno não gerou sólido");
  }
  return solido;
}

/**
 * Vetor perpendicular a `w`, escolhido como `Vector.orthogonal()` do Blender
 * (`ortho_v3_v3`): parte do eixo de maior componente. O gerar.py usa esse
 * vetor para pôr o primeiro vértice do polígono de `tronco` e `cilindro`;
 * reproduzir a regra dá os mesmos vértices. Não normalizado.
 */
export function ortogonal(w: Vetor3): [number, number, number] {
  const x = Math.abs(w[0]);
  const y = Math.abs(w[1]);
  const z = Math.abs(w[2]);
  const eixo = x > y ? (x > z ? 0 : 2) : y > z ? 1 : 2;
  if (eixo === 0) return [-w[1] - w[2], w[0], w[0]];
  if (eixo === 1) return [w[1], -w[0] - w[2], w[1]];
  return [w[2], w[2], -w[0] - w[1]];
}

/**
 * Tronco de cone de diâmetro `d0` em `p0` até `d1` em `p1`: polígono regular
 * de `lados` vértices em cada ponta. Equivale ao `tronco` do gerar.py.
 */
export function tronco(
  m: ManifoldToplevel,
  e: Escopo,
  d0: number,
  d1: number,
  p0: Vetor3,
  p1: Vetor3,
  lados: number = SEGMENTOS,
): Manifold {
  exigirFinito("tronco", [d0, d1, ...p0, ...p1]);
  if (!(d0 > 0 && d1 > 0)) {
    throw new Error("tronco: diâmetro deve ser positivo");
  }
  if (!Number.isInteger(lados) || lados < 3) {
    throw new Error("tronco: lados deve ser inteiro >= 3");
  }
  const eixo: Vetor3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const comprimento = Math.hypot(...eixo);
  if (!(comprimento > 1e-9)) {
    throw new Error("tronco: os dois pontos não podem coincidir");
  }
  const w: Vetor3 = [eixo[0] / comprimento, eixo[1] / comprimento, eixo[2] / comprimento];
  const o = ortogonal(w);
  const no = Math.hypot(...o);
  const u: Vetor3 = [o[0] / no, o[1] / no, o[2] / no];
  // v = w x u: o vértice i fica em u*cos + v*sen, como no gerar.py.
  const v: Vetor3 = [
    w[1] * u[2] - w[2] * u[1],
    w[2] * u[0] - w[0] * u[2],
    w[0] * u[1] - w[1] * u[0],
  ];
  const reto = e.guardar(m.Manifold.cylinder(comprimento, d0 / 2, d1 / 2, lados));
  return e.guardar(
    reto.transform([
      u[0], u[1], u[2], 0,
      v[0], v[1], v[2], 0,
      w[0], w[1], w[2], 0,
      p0[0], p0[1], p0[2], 1,
    ]),
  );
}

/** Cilindro de `p0` a `p1`. Equivale ao `cilindro` do gerar.py. */
export function cilindro(
  m: ManifoldToplevel,
  e: Escopo,
  diametro: number,
  p0: Vetor3,
  p1: Vetor3,
  lados: number = SEGMENTOS,
): Manifold {
  return tronco(m, e, diametro, diametro, p0, p1, lados);
}

/**
 * Contorno do furo oblongo: dois meios círculos de 13 pontos, centro em
 * (cx, cy), eixo maior em X ou em Y. Mesmos pontos do `oblongo` do gerar.py.
 */
export function contornoOblongo(
  largura: number,
  comprimento: number,
  cx: number,
  cy: number,
  eixo: "x" | "y" = "x",
): [number, number][] {
  exigirFinito("oblongo", [largura, comprimento, cx, cy]);
  if (!(largura > 0)) throw new Error("oblongo: largura deve ser positiva");
  // Com comprimento igual à largura os dois meios círculos coincidem nas pontas: use `cilindro`.
  if (!(comprimento > largura)) {
    throw new Error("oblongo: comprimento deve ser maior que a largura");
  }
  if (eixo !== "x" && eixo !== "y") throw new Error("oblongo: eixo deve ser x ou y");
  const r = largura / 2;
  const a = (comprimento - largura) / 2;
  const pts: [number, number][] = [];
  for (const [centro, inicio] of [
    [a, -Math.PI / 2],
    [-a, Math.PI / 2],
  ] as const) {
    for (let i = 0; i < 13; i++) {
      const angulo = inicio + (Math.PI * i) / 12;
      pts.push([centro + r * Math.cos(angulo), r * Math.sin(angulo)]);
    }
  }
  return eixo === "x" ? pts.map(([p, q]) => [cx + p, cy + q]) : pts.map(([p, q]) => [cx - q, cy + p]);
}

/** Furo oblongo vertical, de `z0` a `z1`. Equivale ao `oblongo` do gerar.py. */
export function oblongo(
  m: ManifoldToplevel,
  e: Escopo,
  largura: number,
  comprimento: number,
  cx: number,
  cy: number,
  z0: number,
  z1: number,
  eixo: "x" | "y" = "x",
): Manifold {
  return prisma(m, e, contornoOblongo(largura, comprimento, cx, cy, eixo), z0, z1);
}

/**
 * Contorno em U: base em v = 0, paredes até `altura`, canal a partir de
 * `fundo`. Igual ao `perfil_u` do gerar.py.
 */
export function perfilU(
  largura: number,
  altura: number,
  parede: number,
  fundo: number,
): [number, number][] {
  exigirFinito("perfilU", [largura, altura, parede, fundo]);
  if (!(largura > 0 && altura > 0 && parede > 0 && fundo > 0)) {
    throw new Error("perfilU: medidas devem ser positivas");
  }
  if (!(2 * parede < largura)) {
    throw new Error("perfilU: as duas paredes não cabem na largura");
  }
  if (!(fundo < altura)) {
    throw new Error("perfilU: o fundo deve ser menor que a altura");
  }
  const a = largura / 2;
  const b = largura / 2 - parede;
  return [
    [-a, 0],
    [a, 0],
    [a, altura],
    [b, altura],
    [b, fundo],
    [-b, fundo],
    [-b, altura],
    [-a, altura],
  ];
}

function emLista(ferramentas: Manifold | readonly Manifold[]): readonly Manifold[] {
  return Array.isArray(ferramentas) ? (ferramentas as readonly Manifold[]) : [ferramentas as Manifold];
}

/**
 * Soma à base um sólido ou vários, um por vez, como `unir` do gerar.py.
 * A base e as ferramentas continuam no escopo; o resultado também.
 */
export function unir(e: Escopo, base: Manifold, ferramentas: Manifold | readonly Manifold[]): Manifold {
  let resultado = base;
  for (const ferramenta of emLista(ferramentas)) {
    resultado = e.guardar(resultado.add(ferramenta));
  }
  return resultado;
}

/** Tira da base um sólido ou vários, um por vez, como `cortar` do gerar.py. */
export function cortar(e: Escopo, base: Manifold, ferramentas: Manifold | readonly Manifold[]): Manifold {
  let resultado = base;
  for (const ferramenta of emLista(ferramentas)) {
    resultado = e.guardar(resultado.subtract(ferramenta));
  }
  return resultado;
}
