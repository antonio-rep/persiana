import { describe, expect, it } from "vitest";
import {
  FOV_VERTICAL_GRAUS,
  MARGEM,
  POLAR_MAX_GRAUS,
  POLAR_MIN_GRAUS,
  RAIO_MINIMO,
  VISTAS,
  ZOOM_MAX,
  ZOOM_MIN,
  distanciaDeEnquadramento,
  distanciaParaCaixa,
  esferaDaCaixa,
  girar,
  limitarZoom,
  normalizar,
  posicionar,
  vistaAtual,
} from "./enquadramento";
import type { Caixa, Vetor } from "./enquadramento";

const RAD = Math.PI / 180;
const comprimento = (v: Vetor): number => Math.hypot(...v);
const menos = (a: Vetor, b: Vetor): Vetor => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const escalar = (a: Vetor, b: Vetor): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const polarDe = (v: Vetor): number => Math.acos(v[2] / comprimento(v)) / RAD;
const azimuteDe = (v: Vetor): number => Math.atan2(v[1], v[0]) / RAD;

function perto(a: Vetor, b: Vetor, casas = 9): void {
  for (let i = 0; i < 3; i++) expect(a[i]).toBeCloseTo(b[i]!, casas);
}

/** Meios-ângulos vertical e horizontal do visor, em radianos. */
function meiosAngulos(fov: number, aspecto: number): [number, number] {
  const v = (fov / 2) * RAD;
  return [v, Math.atan(Math.tan(v) * aspecto)];
}

const PONTEIRA: Caixa = { min: [-51.1, -5, 0], max: [51.1, 5, 27.2] };
/** Vão da janela de referência: largura, profundidade, altura. */
const JANELA: Caixa = { min: [0, 0, 0], max: [2330, 160, 1440] };

describe("normalizar", () => {
  it("devolve comprimento 1 na mesma direção", () => {
    perto(normalizar([3, 0, 4]), [0.6, 0, 0.8]);
  });

  it.each([
    [[0, 0, 0]],
    [[Number.NaN, 1, 0]],
    [[Number.POSITIVE_INFINITY, 0, 0]],
    [[1, 2] as unknown as number[]],
  ])("recusa %j", (v) => {
    expect(() => normalizar(v as unknown as Vetor)).toThrow(RangeError);
  });
});

describe("VISTAS", () => {
  it("todas têm comprimento 1", () => {
    for (const d of Object.values(VISTAS)) expect(comprimento(d)).toBeCloseTo(1, 12);
  });

  it("frente olha para +Y, lado para -X, cima para -Z", () => {
    expect(VISTAS.frente).toEqual([0, -1, 0]);
    expect(VISTAS.lado).toEqual([1, 0, 0]);
    expect(VISTAS.cima[2]).toBeGreaterThan(0.999);
  });

  it("cima não fica no polo e deixa +Y para cima na tela", () => {
    expect(polarDe(VISTAS.cima)).toBeCloseTo(POLAR_MIN_GRAUS, 9);
    expect(VISTAS.cima[0]).toBe(0);
    expect(VISTAS.cima[1]).toBeLessThan(0);
  });

  it("perspectiva vê de frente, da direita e de cima", () => {
    const [x, y, z] = VISTAS.perspectiva;
    expect(x).toBeGreaterThan(0);
    expect(y).toBeLessThan(0);
    expect(z).toBeGreaterThan(0);
  });
});

describe("esferaDaCaixa", () => {
  it("centro no meio e raio de meia diagonal", () => {
    const e = esferaDaCaixa({ min: [0, 0, 0], max: [6, 8, 0] });
    expect(e.centro).toEqual([3, 4, 0]);
    expect(e.raio).toBe(5);
  });

  it("contém os oito cantos da caixa", () => {
    const min: Vetor = [-51.1, -5, 0];
    const max: Vetor = [51.1, 5, 27.2];
    const e = esferaDaCaixa({ min, max });
    for (const x of [min[0], max[0]]) {
      for (const y of [min[1], max[1]]) {
        for (const z of [min[2], max[2]]) {
          expect(comprimento(menos([x, y, z], e.centro))).toBeLessThanOrEqual(e.raio + 1e-9);
        }
      }
    }
  });

  it("caixa de um ponto usa o raio mínimo", () => {
    expect(esferaDaCaixa({ min: [1, 2, 3], max: [1, 2, 3] })).toEqual({
      centro: [1, 2, 3],
      raio: RAIO_MINIMO,
    });
  });

  it.each([
    ["invertida", [1, 0, 0], [0, 1, 1]],
    ["vazia do Three.js", [Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]],
    ["NaN", [0, Number.NaN, 0], [1, 1, 1]],
    ["estoura", [-1e308, -1e308, -1e308], [1e308, 1e308, 1e308]],
  ])("recusa caixa %s", (_nome, min, max) => {
    expect(() => esferaDaCaixa({ min: min as unknown as Vetor, max: max as unknown as Vetor })).toThrow(
      RangeError,
    );
  });
});

describe("distanciaDeEnquadramento", () => {
  it.each([0.2, 0.5, 1, 16 / 9, 3, 6])(
    "proporção %s: a esfera cabe nos dois sentidos, encostando com a margem no mais apertado",
    (aspecto) => {
      const raio = 50;
      const d = distanciaDeEnquadramento(raio, FOV_VERTICAL_GRAUS, aspecto);
      const [vertical, horizontal] = meiosAngulos(FOV_VERTICAL_GRAUS, aspecto);
      // Ângulo que a esfera ocupa vista dessa distância.
      const ocupado = Math.asin(raio / d);
      expect(ocupado).toBeLessThan(vertical);
      expect(ocupado).toBeLessThan(horizontal);
      expect(Math.sin(Math.min(vertical, horizontal)) * d).toBeCloseTo(raio * MARGEM, 9);
    },
  );

  it("visor em pé: chega mais perto que a conta antiga (fov x proporção), que sobrava", () => {
    // atan(tan(v) x a) > v x a para a < 1: a conta antiga subestimava o ângulo
    // horizontal e afastava mais que o necessário. Nunca cortava a peça.
    for (const aspecto of [0.2, 0.5, 0.9]) {
      const nova = distanciaDeEnquadramento(50, FOV_VERTICAL_GRAUS, aspecto);
      const antiga = (50 / Math.sin((FOV_VERTICAL_GRAUS * aspecto * Math.PI) / 360)) * MARGEM;
      expect(nova).toBeLessThan(antiga);
      expect(nova).toBeGreaterThan(antiga * 0.95);
    }
  });

  it("visor largo: manda o ângulo vertical, e a distância não muda com a largura", () => {
    const a = distanciaDeEnquadramento(50, FOV_VERTICAL_GRAUS, 2);
    expect(distanciaDeEnquadramento(50, FOV_VERTICAL_GRAUS, 5)).toBe(a);
  });

  it("proporcional ao raio", () => {
    const a = distanciaDeEnquadramento(10, FOV_VERTICAL_GRAUS, 1.5);
    expect(distanciaDeEnquadramento(1000, FOV_VERTICAL_GRAUS, 1.5)).toBeCloseTo(a * 100, 6);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    "proporção inválida (%s) vale como 1",
    (aspecto) => {
      expect(distanciaDeEnquadramento(50, FOV_VERTICAL_GRAUS, aspecto)).toBe(
        distanciaDeEnquadramento(50, FOV_VERTICAL_GRAUS, 1),
      );
    },
  );

  it.each([0, -3, Number.NaN, Number.POSITIVE_INFINITY])("recusa raio %s", (raio) => {
    expect(() => distanciaDeEnquadramento(raio, FOV_VERTICAL_GRAUS, 1)).toThrow(RangeError);
  });

  it.each([0, 180, -10, Number.NaN])("recusa campo de visão %s", (fov) => {
    expect(() => distanciaDeEnquadramento(50, fov, 1)).toThrow(RangeError);
  });
});

describe("limitarZoom", () => {
  it("prende entre os limites e troca inválido por 1", () => {
    expect(limitarZoom(1)).toBe(1);
    expect(limitarZoom(0)).toBe(ZOOM_MIN);
    expect(limitarZoom(-5)).toBe(ZOOM_MIN);
    expect(limitarZoom(1e9)).toBe(ZOOM_MAX);
    expect(limitarZoom(Number.NaN)).toBe(1);
    expect(limitarZoom(Number.POSITIVE_INFINITY)).toBe(1);
  });
});

/** Maior coordenada normalizada dos cantos na tela (1 = encosta na borda) e menor profundidade. */
function ocupacao(caixa: Caixa, posicao: Vetor, alvo: Vetor, fov: number, aspecto: number) {
  const d = normalizar(menos(posicao, alvo));
  const xy = Math.hypot(d[0], d[1]);
  const direita: Vetor = xy > 1e-12 ? [-d[1] / xy, d[0] / xy, 0] : [1, 0, 0];
  const cima: Vetor = [
    d[1] * direita[2] - d[2] * direita[1],
    d[2] * direita[0] - d[0] * direita[2],
    d[0] * direita[1] - d[1] * direita[0],
  ];
  const tanV = Math.tan((fov / 2) * RAD);
  const tanH = tanV * aspecto;
  let maior = 0;
  let menorProfundidade = Infinity;
  for (const x of [caixa.min[0], caixa.max[0]]) {
    for (const y of [caixa.min[1], caixa.max[1]]) {
      for (const z of [caixa.min[2], caixa.max[2]]) {
        const p = menos([x, y, z], posicao);
        const profundidade = -escalar(p, d);
        menorProfundidade = Math.min(menorProfundidade, profundidade);
        maior = Math.max(
          maior,
          Math.abs(escalar(p, direita)) / (profundidade * tanH),
          Math.abs(escalar(p, cima)) / (profundidade * tanV),
        );
      }
    }
  }
  return { maior, menorProfundidade };
}

const DIRECOES: Vetor[] = [
  ...Object.values(VISTAS),
  [0, 0, 1],
  [0, 0, -1],
  [-1, 0, 0],
  [0, 1, 0],
  [0.3, 0.8, -0.4],
  [-0.7, -0.2, 0.1],
];

describe("distanciaParaCaixa", () => {
  it.each([0.3, 0.8, 1, 16 / 9, 2.9])(
    "proporção %s: os oito cantos cabem e algum encosta na margem, de qualquer lado",
    (aspecto) => {
      for (const caixa of [PONTEIRA, JANELA]) {
        const centro = esferaDaCaixa(caixa).centro;
        for (const direcao of DIRECOES) {
          const d = normalizar(direcao);
          const distancia = distanciaParaCaixa(caixa, d, FOV_VERTICAL_GRAUS, aspecto);
          // Sem a margem, o canto mais apertado encosta na borda do visor.
          const justa = distancia / MARGEM;
          const posicao: Vetor = [
            centro[0] + d[0] * justa,
            centro[1] + d[1] * justa,
            centro[2] + d[2] * justa,
          ];
          const { maior, menorProfundidade } = ocupacao(caixa, posicao, centro, FOV_VERTICAL_GRAUS, aspecto);
          expect(menorProfundidade).toBeGreaterThan(0);
          expect(maior).toBeCloseTo(1, 9);
        }
      }
    },
  );

  it("nunca passa da distância da esfera, e é bem menor para peça comprida vista de frente", () => {
    for (const caixa of [PONTEIRA, JANELA]) {
      const daEsfera = distanciaDeEnquadramento(esferaDaCaixa(caixa).raio, FOV_VERTICAL_GRAUS, 2.5);
      for (const direcao of DIRECOES) {
        expect(distanciaParaCaixa(caixa, direcao, FOV_VERTICAL_GRAUS, 2.5)).toBeLessThanOrEqual(
          daEsfera,
        );
      }
    }
    const frente = distanciaParaCaixa(JANELA, VISTAS.frente, FOV_VERTICAL_GRAUS, 1.6);
    const esfera = distanciaDeEnquadramento(esferaDaCaixa(JANELA).raio, FOV_VERTICAL_GRAUS, 1.6);
    expect(frente).toBeLessThan(esfera * 0.7);
  });

  it("janela de frente em visor largo: a altura manda (meia altura / tan + meia profundidade)", () => {
    const d = distanciaParaCaixa(JANELA, VISTAS.frente, FOV_VERTICAL_GRAUS, 3);
    const esperado = (720 / Math.tan((FOV_VERTICAL_GRAUS / 2) * RAD) + 80) * MARGEM;
    expect(d).toBeCloseTo(esperado, 6);
  });

  it("aceita direção sem comprimento 1", () => {
    expect(distanciaParaCaixa(PONTEIRA, [0, -9, 0], FOV_VERTICAL_GRAUS, 1)).toBeCloseTo(
      distanciaParaCaixa(PONTEIRA, [0, -1, 0], FOV_VERTICAL_GRAUS, 1),
      9,
    );
  });

  it("caixa de um ponto: distância da esfera mínima, sem zero nem NaN", () => {
    const ponto: Caixa = { min: [5, 5, 5], max: [5, 5, 5] };
    expect(distanciaParaCaixa(ponto, VISTAS.frente, FOV_VERTICAL_GRAUS, 1)).toBe(
      distanciaDeEnquadramento(RAIO_MINIMO, FOV_VERTICAL_GRAUS, 1),
    );
  });

  it("recusa caixa inválida, direção nula e campo de visão inválido", () => {
    const vazia: Caixa = { min: [1, 1, 1], max: [0, 0, 0] };
    expect(() => distanciaParaCaixa(vazia, VISTAS.frente, FOV_VERTICAL_GRAUS, 1)).toThrow(RangeError);
    expect(() => distanciaParaCaixa(PONTEIRA, [0, 0, 0], FOV_VERTICAL_GRAUS, 1)).toThrow(RangeError);
    expect(() => distanciaParaCaixa(PONTEIRA, VISTAS.frente, 180, 1)).toThrow(RangeError);
  });
});

describe("posicionar", () => {
  it.each(Object.entries(VISTAS))("vista %s: câmera na direção pedida, olhando o centro", (_n, direcao) => {
    const pose = posicionar(PONTEIRA, { direcao, zoom: 1 }, FOV_VERTICAL_GRAUS, 1.6);
    expect(pose.alvo).toEqual(esferaDaCaixa(PONTEIRA).centro);
    const delta = menos(pose.posicao, pose.alvo);
    expect(comprimento(delta)).toBeCloseTo(
      distanciaParaCaixa(PONTEIRA, direcao, FOV_VERTICAL_GRAUS, 1.6),
      9,
    );
    perto(normalizar(delta), direcao);
  });

  it("zoom 1 deixa a peça inteira no visor, com folga", () => {
    for (const direcao of DIRECOES) {
      const pose = posicionar(JANELA, { direcao, zoom: 1 }, FOV_VERTICAL_GRAUS, 1.4);
      const { maior } = ocupacao(JANELA, pose.posicao, pose.alvo, FOV_VERTICAL_GRAUS, 1.4);
      expect(maior).toBeLessThan(1);
      expect(maior).toBeGreaterThan(0.8);
    }
  });

  it("aceita direção sem comprimento 1", () => {
    const a = posicionar(PONTEIRA, { direcao: [0, -7, 0], zoom: 1 }, FOV_VERTICAL_GRAUS, 1);
    const b = posicionar(PONTEIRA, { direcao: [0, -1, 0], zoom: 1 }, FOV_VERTICAL_GRAUS, 1);
    perto(a.posicao, b.posicao);
  });

  it("zoom multiplica a distância e respeita os limites", () => {
    const justa = distanciaParaCaixa(PONTEIRA, VISTAS.frente, FOV_VERTICAL_GRAUS, 1);
    const pose = (zoom: number) =>
      posicionar(PONTEIRA, { direcao: VISTAS.frente, zoom }, FOV_VERTICAL_GRAUS, 1);
    const dist = (zoom: number): number => comprimento(menos(pose(zoom).posicao, pose(zoom).alvo));
    expect(dist(0.5)).toBeCloseTo(justa * 0.5, 9);
    expect(dist(1e-9)).toBeCloseTo(pose(1).distanciaMin, 9);
    // Para longe vale o zoom máximo sobre a distância justa, que nunca passa do teto da esfera.
    expect(dist(1e9)).toBeCloseTo(justa * ZOOM_MAX, 9);
    expect(dist(1e9)).toBeLessThanOrEqual(pose(1).distanciaMax);
  });

  it.each([0.3, 1, 2.5])(
    "proporção %s: a peça fica entre os planos de corte em todo o intervalo de zoom",
    (aspecto) => {
      const raio = esferaDaCaixa(PONTEIRA).raio;
      for (const zoom of [ZOOM_MIN, 1, ZOOM_MAX]) {
        const pose = posicionar(PONTEIRA, { direcao: VISTAS.perspectiva, zoom }, FOV_VERTICAL_GRAUS, aspecto);
        const distancia = comprimento(menos(pose.posicao, pose.alvo));
        expect(pose.distanciaMin).toBeLessThanOrEqual(distancia + 1e-9);
        expect(pose.distanciaMax).toBeGreaterThanOrEqual(distancia - 1e-9);
        expect(pose.perto).toBeGreaterThan(0);
        expect(pose.perto).toBeLessThan(pose.distanciaMin);
        // Ponto mais distante da esfera, visto da maior distância.
        expect(pose.longe).toBeGreaterThanOrEqual(pose.distanciaMax + raio);
        // Precisão de profundidade: razão moderada entre os planos.
        expect(pose.longe / pose.perto).toBeLessThan(20_000);
      }
    },
  );

  it("limites vêm da esfera: não dependem do zoom nem do lado de onde se olha", () => {
    const a = posicionar(PONTEIRA, { direcao: VISTAS.lado, zoom: 0.2 }, FOV_VERTICAL_GRAUS, 1);
    const b = posicionar(PONTEIRA, { direcao: VISTAS.cima, zoom: 5 }, FOV_VERTICAL_GRAUS, 1);
    expect([a.perto, a.longe, a.distanciaMin, a.distanciaMax]).toEqual([
      b.perto,
      b.longe,
      b.distanciaMin,
      b.distanciaMax,
    ]);
    const daEsfera = distanciaDeEnquadramento(esferaDaCaixa(PONTEIRA).raio, FOV_VERTICAL_GRAUS, 1);
    expect(a.distanciaMin).toBeCloseTo(daEsfera * ZOOM_MIN, 9);
    expect(a.distanciaMax).toBeCloseTo(daEsfera * ZOOM_MAX, 9);
  });
});

describe("vistaAtual", () => {
  it("é o inverso de posicionar", () => {
    const vista = { direcao: normalizar([0.3, -0.8, 0.4]), zoom: 0.37 };
    const pose = posicionar(PONTEIRA, vista, FOV_VERTICAL_GRAUS, 1.3);
    const lida = vistaAtual(pose.posicao, pose.alvo, PONTEIRA, FOV_VERTICAL_GRAUS, 1.3);
    perto(lida.direcao, vista.direcao);
    expect(lida.zoom).toBeCloseTo(0.37, 9);
  });

  it("trocar a peça mantém direção e zoom relativo, com o alvo no centro novo", () => {
    const vista = { direcao: normalizar([-0.5, -0.5, 0.2]), zoom: 0.6 };
    const antes = posicionar(PONTEIRA, vista, FOV_VERTICAL_GRAUS, 1.5);
    const lida = vistaAtual(antes.posicao, antes.alvo, PONTEIRA, FOV_VERTICAL_GRAUS, 1.5);
    const depois = posicionar(JANELA, lida, FOV_VERTICAL_GRAUS, 1.5);
    expect(depois.alvo).toEqual(esferaDaCaixa(JANELA).centro);
    perto(normalizar(menos(depois.posicao, depois.alvo)), vista.direcao);
    const justa = distanciaParaCaixa(JANELA, vista.direcao, FOV_VERTICAL_GRAUS, 1.5);
    expect(comprimento(menos(depois.posicao, depois.alvo))).toBeCloseTo(justa * 0.6, 6);
  });

  it("mesma peça de novo: a câmera não sai do lugar", () => {
    const vista = { direcao: normalizar([0.2, -0.9, 0.5]), zoom: 1.7 };
    const antes = posicionar(PONTEIRA, vista, FOV_VERTICAL_GRAUS, 2);
    const lida = vistaAtual(antes.posicao, antes.alvo, PONTEIRA, FOV_VERTICAL_GRAUS, 2);
    perto(posicionar(PONTEIRA, lida, FOV_VERTICAL_GRAUS, 2).posicao, antes.posicao, 6);
  });

  it("alvo deslocado pelo usuário: vale a direção câmera - alvo", () => {
    const lida = vistaAtual([100, 0, 0], [90, 0, 0], PONTEIRA, FOV_VERTICAL_GRAUS, 1);
    perto(lida.direcao, [1, 0, 0]);
  });

  it("zoom lido fica dentro dos limites", () => {
    expect(vistaAtual([1e7, 0, 0], [0, 0, 0], PONTEIRA, FOV_VERTICAL_GRAUS, 1).zoom).toBe(ZOOM_MAX);
    expect(vistaAtual([1e-6, 0, 0], [0, 0, 0], PONTEIRA, FOV_VERTICAL_GRAUS, 1).zoom).toBe(ZOOM_MIN);
  });

  it.each([
    ["câmera em cima do alvo", [1, 2, 3], [1, 2, 3]],
    ["NaN", [Number.NaN, 0, 0], [0, 0, 0]],
    ["infinito", [0, 0, 0], [Number.POSITIVE_INFINITY, 0, 0]],
  ])("%s: volta à perspectiva com zoom 1", (_nome, posicao, alvo) => {
    expect(
      vistaAtual(posicao as unknown as Vetor, alvo as unknown as Vetor, PONTEIRA, FOV_VERTICAL_GRAUS, 1),
    ).toEqual({ direcao: VISTAS.perspectiva, zoom: 1 });
  });
});

describe("girar", () => {
  it("azimute gira em torno de Z sem mudar a altura", () => {
    const d = girar(VISTAS.frente, 90, 0);
    perto(d, [1, 0, 0]);
    const p = girar(VISTAS.perspectiva, 37, 0);
    expect(p[2]).toBeCloseTo(VISTAS.perspectiva[2], 12);
    expect(azimuteDe(p) - azimuteDe(VISTAS.perspectiva)).toBeCloseTo(37, 9);
  });

  it("polar sobe e desce sem mudar o azimute", () => {
    const d = girar(VISTAS.frente, 0, -30);
    expect(polarDe(d)).toBeCloseTo(60, 9);
    expect(azimuteDe(d)).toBeCloseTo(-90, 9);
    expect(d[2]).toBeGreaterThan(0);
  });

  it("não passa dos polos", () => {
    expect(polarDe(girar(VISTAS.frente, 0, -500))).toBeCloseTo(POLAR_MIN_GRAUS, 9);
    expect(polarDe(girar(VISTAS.frente, 0, 500))).toBeCloseTo(POLAR_MAX_GRAUS, 9);
  });

  it("volta completa devolve a mesma direção", () => {
    let d = VISTAS.perspectiva;
    for (let i = 0; i < 24; i++) d = girar(d, 15, 0);
    perto(d, VISTAS.perspectiva);
  });

  it("resultado tem comprimento 1, mesmo partindo de vetor longo", () => {
    expect(comprimento(girar([0, -40, 9], 15, 10))).toBeCloseTo(1, 12);
  });

  it("partindo exatamente do polo não produz NaN", () => {
    const d = girar([0, 0, 1], 15, 0);
    expect(d.every(Number.isFinite)).toBe(true);
    expect(polarDe(d)).toBeCloseTo(POLAR_MIN_GRAUS, 9);
  });

  it("ângulo inválido não muda a direção", () => {
    perto(girar(VISTAS.lado, Number.NaN, 10), VISTAS.lado);
    perto(girar(VISTAS.lado, 10, Number.POSITIVE_INFINITY), VISTAS.lado);
  });

  it("sempre perpendicular ao eixo certo: a vista de cima girada continua de cima", () => {
    const d = girar(VISTAS.cima, 90, 0);
    expect(escalar(d, [0, 0, 1])).toBeCloseTo(VISTAS.cima[2], 12);
  });
});
