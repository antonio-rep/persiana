/**
 * Contas da câmera orbital, sem DOM e sem Three.js: onde pôr a câmera para a
 * peça caber no visor, como manter a vista ao trocar a peça e como girar por
 * teclado. Z para cima. Vetores são trios de números. Ver D37.
 */

export type Vetor = readonly [number, number, number];

export interface Caixa {
  readonly min: Vetor;
  readonly max: Vetor;
}

export interface Esfera {
  readonly centro: Vetor;
  readonly raio: number;
}

/** Onde a câmera fica e os limites que valem para essa peça. */
export interface PoseDaCamera {
  readonly posicao: Vetor;
  readonly alvo: Vetor;
  readonly perto: number;
  readonly longe: number;
  readonly distanciaMin: number;
  readonly distanciaMax: number;
}

/** Direção (do alvo para a câmera) e zoom relativo ao enquadramento (1 = peça inteira). */
export interface Vista {
  readonly direcao: Vetor;
  readonly zoom: number;
}

export const FOV_VERTICAL_GRAUS = 35;
/** Folga em volta da esfera envolvente. */
export const MARGEM = 1.1;
/** Limites da distância, em vezes a distância de enquadramento. */
export const ZOOM_MIN = 0.05;
export const ZOOM_MAX = 8;
/** Peça menor que isto (mm) é enquadrada como se tivesse este raio. */
export const RAIO_MINIMO = 0.5;
/** O giro por teclado não chega aos polos, onde a vista perde o "para cima". */
export const POLAR_MIN_GRAUS = 1;
export const POLAR_MAX_GRAUS = 179;

const RAD = Math.PI / 180;

function finito(v: Vetor): boolean {
  return v.length === 3 && v.every((n) => typeof n === "number" && Number.isFinite(n));
}

function comprimento(v: Vetor): number {
  return Math.hypot(v[0], v[1], v[2]);
}

export function normalizar(v: Vetor): Vetor {
  const c = finito(v) ? comprimento(v) : 0;
  if (!(c > 0) || !Number.isFinite(c)) {
    throw new RangeError("normalizar: vetor nulo ou não finito");
  }
  return [v[0] / c, v[1] / c, v[2] / c];
}

export type NomeDaVista = "perspectiva" | "frente" | "lado" | "cima";

/** Direção do alvo para a câmera em cada vista com nome. */
export const VISTAS: Readonly<Record<NomeDaVista, Vetor>> = {
  perspectiva: normalizar([0.9, -1.4, 0.8]),
  /** Câmera em -Y, olhando para +Y. */
  frente: [0, -1, 0],
  /** Câmera em +X, olhando para -X. */
  lado: [1, 0, 0],
  /** Câmera em +Z; inclinada um mínimo para -Y, para +Y ficar para cima na tela. */
  cima: normalizar([0, -Math.sin(POLAR_MIN_GRAUS * RAD), Math.cos(POLAR_MIN_GRAUS * RAD)]),
};

export function esferaDaCaixa(caixa: Caixa): Esfera {
  const { min, max } = caixa;
  if (!finito(min) || !finito(max) || min.some((n, i) => n > max[i]!)) {
    throw new RangeError("esferaDaCaixa: caixa vazia ou não finita");
  }
  const centro: Vetor = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const diagonal = comprimento([max[0] - min[0], max[1] - min[1], max[2] - min[2]]);
  if (!Number.isFinite(diagonal)) {
    throw new RangeError("esferaDaCaixa: caixa grande demais");
  }
  return { centro, raio: Math.max(diagonal / 2, RAIO_MINIMO) };
}

/** Proporção largura/altura utilizável: valor inválido vira 1. */
function proporcaoSegura(aspecto: number): number {
  return Number.isFinite(aspecto) && aspecto > 0 ? aspecto : 1;
}

/**
 * Distância do centro da esfera em que ela cabe inteira no visor, com margem.
 * Vale o menor dos dois meios-ângulos (vertical e horizontal).
 */
export function distanciaDeEnquadramento(
  raio: number,
  fovVerticalGraus: number,
  aspecto: number,
): number {
  if (!(raio > 0) || !Number.isFinite(raio)) {
    throw new RangeError("distanciaDeEnquadramento: raio deve ser positivo");
  }
  if (!(fovVerticalGraus > 0 && fovVerticalGraus < 180)) {
    throw new RangeError("distanciaDeEnquadramento: campo de visão fora de 0 a 180 graus");
  }
  const vertical = (fovVerticalGraus / 2) * RAD;
  const horizontal = Math.atan(Math.tan(vertical) * proporcaoSegura(aspecto));
  return (raio / Math.sin(Math.min(vertical, horizontal))) * MARGEM;
}

/** Eixos da câmera (direita e cima na tela) para quem olha de `d` para o alvo, com Z para cima. */
function eixosDaTela(d: Vetor): { direita: Vetor; cima: Vetor } {
  // direita = Z x d; no polo (d paralelo a Z) o produto some e vale +X.
  const comprimentoXY = Math.hypot(d[0], d[1]);
  const direita: Vetor =
    comprimentoXY > 1e-12 ? [-d[1] / comprimentoXY, d[0] / comprimentoXY, 0] : [1, 0, 0];
  // cima = d x direita
  const cima: Vetor = [
    d[1] * direita[2] - d[2] * direita[1],
    d[2] * direita[0] - d[0] * direita[2],
    d[0] * direita[1] - d[1] * direita[0],
  ];
  return { direita, cima };
}

/**
 * Distância do centro da caixa em que os oito cantos cabem no visor, vista da
 * direção dada, com margem. Mais justa que a da esfera: uma peça comprida
 * vista de frente ocupa a largura do visor.
 */
export function distanciaParaCaixa(
  caixa: Caixa,
  direcao: Vetor,
  fovVerticalGraus: number,
  aspecto: number,
): number {
  const esfera = esferaDaCaixa(caixa);
  if (!(fovVerticalGraus > 0 && fovVerticalGraus < 180)) {
    throw new RangeError("distanciaParaCaixa: campo de visão fora de 0 a 180 graus");
  }
  const d = normalizar(direcao);
  const { direita, cima } = eixosDaTela(d);
  const tanVertical = Math.tan((fovVerticalGraus / 2) * RAD);
  const tanHorizontal = tanVertical * proporcaoSegura(aspecto);
  const meio: Vetor = [
    (caixa.max[0] - caixa.min[0]) / 2,
    (caixa.max[1] - caixa.min[1]) / 2,
    (caixa.max[2] - caixa.min[2]) / 2,
  ];
  let distancia = 0;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const p: Vetor = [sx * meio[0], sy * meio[1], sz * meio[2]];
        const escalar = (e: Vetor): number => p[0] * e[0] + p[1] * e[1] + p[2] * e[2];
        // O canto fica à frente da câmera por (D - p.d); precisa caber nos dois sentidos.
        const frente = escalar(d);
        distancia = Math.max(
          distancia,
          frente + Math.abs(escalar(direita)) / tanHorizontal,
          frente + Math.abs(escalar(cima)) / tanVertical,
        );
      }
    }
  }
  // Caixa de um ponto ou chapa vista de topo: nunca menos que a esfera mínima.
  const minima = distanciaDeEnquadramento(RAIO_MINIMO, fovVerticalGraus, aspecto);
  // A caixa está dentro da esfera: a distância da esfera é teto (protege de arredondamento).
  const teto = distanciaDeEnquadramento(esfera.raio, fovVerticalGraus, aspecto);
  return Math.min(teto, Math.max(minima, distancia * MARGEM));
}

export function limitarZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
}

/**
 * Põe a câmera olhando para o centro da caixa, na direção e no zoom pedidos.
 * Zoom 1 é a caixa justa no visor; os limites de distância vêm da esfera
 * envolvente, para não mudarem conforme o lado de onde se olha.
 */
export function posicionar(
  caixa: Caixa,
  vista: Vista,
  fovVerticalGraus: number,
  aspecto: number,
): PoseDaCamera {
  const esfera = esferaDaCaixa(caixa);
  const d = normalizar(vista.direcao);
  const daEsfera = distanciaDeEnquadramento(esfera.raio, fovVerticalGraus, aspecto);
  const distanciaMin = daEsfera * ZOOM_MIN;
  const distanciaMax = daEsfera * ZOOM_MAX;
  const justa = distanciaParaCaixa(caixa, d, fovVerticalGraus, aspecto);
  const distancia = Math.min(
    distanciaMax,
    Math.max(distanciaMin, justa * limitarZoom(vista.zoom)),
  );
  const c = esfera.centro;
  return {
    posicao: [c[0] + d[0] * distancia, c[1] + d[1] * distancia, c[2] + d[2] * distancia],
    alvo: c,
    // Na menor distância a câmera pode estar dentro da esfera: o plano próximo
    // fica bem antes disso, e o distante depois da esfera vista de mais longe.
    perto: distanciaMin / 5,
    longe: distanciaMax + 2 * esfera.raio,
    distanciaMin,
    distanciaMax,
  };
}

/**
 * Lê a vista em que a câmera está, relativa à caixa da peça mostrada. Câmera
 * em cima do alvo ou com número inválido: devolve a perspectiva com zoom 1.
 */
export function vistaAtual(
  posicao: Vetor,
  alvo: Vetor,
  caixa: Caixa,
  fovVerticalGraus: number,
  aspecto: number,
): Vista {
  const padrao: Vista = { direcao: VISTAS.perspectiva, zoom: 1 };
  if (!finito(posicao) || !finito(alvo)) return padrao;
  const delta: Vetor = [posicao[0] - alvo[0], posicao[1] - alvo[1], posicao[2] - alvo[2]];
  const distancia = comprimento(delta);
  if (!(distancia > 0) || !Number.isFinite(distancia)) return padrao;
  const direcao = normalizar(delta);
  const justa = distanciaParaCaixa(caixa, direcao, fovVerticalGraus, aspecto);
  return { direcao, zoom: limitarZoom(distancia / justa) };
}

/**
 * Gira a direção em torno do eixo Z (azimute) e para cima ou para baixo
 * (polar, medido a partir de +Z), sem passar pelos polos.
 */
export function girar(direcao: Vetor, azimuteGraus: number, polarGraus: number): Vetor {
  const d = normalizar(direcao);
  if (!Number.isFinite(azimuteGraus) || !Number.isFinite(polarGraus)) return d;
  const azimute = Math.atan2(d[1], d[0]) + azimuteGraus * RAD;
  const polarAtual = Math.acos(Math.min(1, Math.max(-1, d[2]))) / RAD;
  const polar =
    Math.min(POLAR_MAX_GRAUS, Math.max(POLAR_MIN_GRAUS, polarAtual + polarGraus)) * RAD;
  const s = Math.sin(polar);
  return [s * Math.cos(azimute), s * Math.sin(azimute), Math.cos(polar)];
}
