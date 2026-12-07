import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { describe, expect, it } from "vitest";
import { geometriaDaVariacao } from "../../teste/comparacao";
import { lerReferenciaDePecas } from "../../teste/referencia";
import { contarVivos } from "../../teste/vivos";
import { batenteDePonta, bercoDoPassador } from "./gabarito-posicao";
import {
  ABA_DA_POSICAO,
  APOIO_DO_BATENTE,
  BASE_ALEM_DO_BERCO,
  BASE_DA_POSICAO,
  FURO_DA_ABA,
  MARCA_DO_BERCO,
  OBLONGO_DA_ABA,
  PAREDE_DA_POSICAO,
  PAREDE_DO_BATENTE,
  camposDoBatente,
  camposDoBerco,
  gabaritosDaConfiguracao,
  medidasDoBatente,
  medidasDoBerco,
} from "./gabaritos";
import type { CamposDoBatente, CamposDoBerco } from "./gabaritos";
import { malhaFechada, malhaParaImprimir } from "./malha";
import { carregarManifold } from "./manifold";
import { passador, camposDoPassador } from "./passador";
import { ehPedido } from "./protocolo";
import { rasgosDoPassador } from "./rasgos";
import { pedidaDaLista } from "./segmentos";

/** Gabarito de posição dos passadores: batente de ponta e berço (F4.10, D52). Sem referência no gerar.py. */

const BATENTE: CamposDoBatente = { c: 100, t: 8, tp: 10.8, folga: 0.2, lmax: 280 };
const BERCO: CamposDoBerco = { c: 100, fw: 0.3, wy: 55.3, tp: 10.8, folga: 0.2, anel: 10, lmax: 280 };

type Faixa = readonly [number, number];

function volumeEm(m: ManifoldToplevel, s: Manifold, x: Faixa, y: Faixa, z: Faixa): number {
  const cubo = m.Manifold.cube([x[1] - x[0], y[1] - y[0], z[1] - z[0]]);
  const sonda = cubo.translate([x[0], y[0], z[0]]);
  const dentro = s.intersect(sonda);
  try {
    return dentro.volume();
  } finally {
    cubo.delete();
    sonda.delete();
    dentro.delete();
  }
}

/** Área do furo oblongo como a primitiva o desenha: dois meios círculos de 12 lados e o retângulo. */
function areaDoOblongo(): number {
  const r = FURO_DA_ABA / 2;
  return 24 * (r * r * Math.sin(Math.PI / 12)) / 2 + (OBLONGO_DA_ABA - FURO_DA_ABA) * FURO_DA_ABA;
}

async function conferirSolido(
  fazer: (m: ManifoldToplevel) => Manifold,
  genero: number,
): Promise<void> {
  const m = await carregarManifold();
  const contagem = contarVivos(m);
  try {
    const s = fazer(m);
    try {
      expect(s.status()).toBe("NoError");
      expect(malhaFechada(malhaParaImprimir(s))).toBe(true);
      const partes = s.decompose();
      expect(partes).toHaveLength(1);
      for (const parte of partes) parte.delete();
      expect(s.genus()).toBe(genero);
    } finally {
      s.delete();
    }
    expect(contagem.criados()).toBeGreaterThan(0);
    expect(contagem.vivos()).toBe(0);
  } finally {
    contagem.parar();
  }
}

describe("medidasDoBatente", () => {
  it("janela padrão: 140,4 mm de largura, tira apoiada 1,2 mm acima da base", () => {
    const r = medidasDoBatente(BATENTE);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.medidas.canal).toBeCloseTo(100.4, 12);
    expect(r.medidas.largura).toBeCloseTo(100.4 + 8 + 32, 12);
    expect(r.medidas.comprimento).toBe(30);
    expect(r.medidas.apoio).toBeCloseTo(3 + 1.2, 12);
    expect(r.medidas.altura).toBeCloseTo(3 + 1.2 + 8, 12);
    expect(r.medidas.furo).toBeCloseTo(50.2 + 4 + 8, 12);
  });

  it("recusa quando não cabe na peça máxima, no limite exato", () => {
    const largura = 100.4 + 8 + 32;
    expect(medidasDoBatente({ ...BATENTE, lmax: largura }).ok).toBe(true);
    const r = medidasDoBatente({ ...BATENTE, lmax: largura - 0.01 });
    expect(r).toEqual({
      ok: false,
      motivo: "o batente de ponta não cabe no comprimento máximo de peça da impressora",
    });
  });

  it("lança com campo que não é número positivo, ou passador que não passa da tira", () => {
    for (const nome of ["c", "t", "tp", "folga", "lmax"] as const) {
      for (const ruim of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, "10", null, undefined]) {
        const campos = { ...BATENTE, [nome]: ruim } as unknown as CamposDoBatente;
        expect(() => medidasDoBatente(campos), `${nome}=${String(ruim)}`).toThrow(
          new RegExp(`batente de ponta: ${nome} deve ser`),
        );
      }
    }
    expect(() => medidasDoBatente({ ...BATENTE, tp: 8 })).toThrow(/tp deve ser maior/);
    expect(() => medidasDoBatente({ ...BATENTE, tp: 8.3 })).toThrow(/tp deve ser maior/);
  });
});

describe("medidasDoBerco", () => {
  it("janela padrão: bolso de 10,4 mm, 151 mm de largura", () => {
    const r = medidasDoBerco(BERCO);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.medidas.bolso).toBeCloseTo(10.4, 12);
    expect(r.medidas.comprimento).toBeCloseTo(10.4 + 8 + 10, 12);
    expect(r.medidas.raiz).toBeCloseTo(51.3, 12);
    expect(r.medidas.fundo).toBeCloseTo(55.5, 12);
    expect(r.medidas.largura).toBeCloseTo(2 * (55.5 + 4 + 16), 12);
    expect(r.medidas.altura).toBeCloseTo(13.8, 12);
    expect(r.medidas.furo).toBeCloseTo(55.5 + 4 + 8, 12);
  });

  it("recusa quando não cabe na peça máxima ou a orelha é curta", () => {
    expect(medidasDoBerco({ ...BERCO, lmax: 151 }).ok).toBe(true);
    expect(medidasDoBerco({ ...BERCO, lmax: 150.9 })).toEqual({
      ok: false,
      motivo: "o berço do passador não cabe no comprimento máximo de peça da impressora",
    });
    // Orelha de 2,5 mm: sobra 1,5 mm de parede, o mínimo. Abaixo disso, recusa.
    expect(medidasDoBerco({ ...BERCO, wy: 52.8 }).ok).toBe(true);
    expect(medidasDoBerco({ ...BERCO, wy: 52.7 })).toEqual({
      ok: false,
      motivo: "a orelha do passador é curta demais para o berço segurar",
    });
  });

  it("lança com campo que não é número positivo", () => {
    for (const nome of ["c", "fw", "wy", "tp", "folga", "anel", "lmax"] as const) {
      for (const ruim of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, "10", null, undefined]) {
        const campos = { ...BERCO, [nome]: ruim } as unknown as CamposDoBerco;
        expect(() => medidasDoBerco(campos), `${nome}=${String(ruim)}`).toThrow(
          new RegExp(`berço do passador: ${nome} deve ser`),
        );
      }
    }
  });

  it("campos: só o que cada peça usa de g", () => {
    const g = geometriaDaVariacao(lerReferenciaDePecas().variacoes[0]!);
    expect(camposDoBatente(g)).toEqual({ c: g.c, t: g.t, tp: g.tp, folga: g.folga, lmax: g.lmax });
    expect(camposDoBerco(g)).toEqual({
      c: g.c,
      fw: g.fw,
      wy: g.wy,
      tp: g.tp,
      folga: g.folga,
      anel: g.anel,
      lmax: g.lmax,
    });
  });
});

const BATENTES: readonly (readonly [string, CamposDoBatente])[] = [
  ["janela padrão", BATENTE],
  ["tira estreita e fina", { c: 40, t: 4, tp: 6.2, folga: 0.1, lmax: 100 }],
  ["tira larga e grossa", { c: 250, t: 15, tp: 19.6, folga: 0.3, lmax: 400 }],
  ["medidas quebradas", { c: 97.3, t: 7.6, tp: 10.25, folga: 0.25, lmax: 233.5 }],
];

describe.each(BATENTES)("batenteDePonta: %s", (_nome, campos) => {
  const r = medidasDoBatente(campos);
  if (!r.ok) throw new Error(`caso recusado: ${r.motivo}`);
  const md = r.medidas;
  const meio = md.canal / 2;
  const fora = meio + PAREDE_DA_POSICAO;

  it("malha fechada, peça única, dois furos, sem objeto vivo", async () => {
    await conferirSolido((m) => batenteDePonta(m, campos), 2);
  });

  it("caixa envolvente e volume calculados à mão", async () => {
    const m = await carregarManifold();
    const s = batenteDePonta(m, campos);
    try {
      const { min, max } = s.boundingBox();
      expect(min[0]).toBeCloseTo(-PAREDE_DO_BATENTE, 6);
      expect(max[0]).toBeCloseTo(APOIO_DO_BATENTE, 6);
      expect(min[1]).toBeCloseTo(-md.largura / 2, 5);
      expect(max[1]).toBeCloseTo(md.largura / 2, 5);
      expect(min[2]).toBeCloseTo(0, 6);
      expect(max[2]).toBeCloseTo(md.altura, 5);
      const base = md.comprimento * md.largura * BASE_DA_POSICAO;
      const furos = 2 * areaDoOblongo() * BASE_DA_POSICAO;
      const parede = PAREDE_DO_BATENTE * 2 * fora * (md.altura - BASE_DA_POSICAO);
      const guias = 2 * APOIO_DO_BATENTE * PAREDE_DA_POSICAO * (md.altura - BASE_DA_POSICAO);
      const apoio = APOIO_DO_BATENTE * md.canal * (md.apoio - BASE_DA_POSICAO);
      expect(s.volume()).toBeCloseTo(base - furos + parede + guias + apoio, 2);
    } finally {
      s.delete();
    }
  });

  it("a tira entra: canal livre da largura da tira com folga, do apoio para cima, até a parede", async () => {
    const m = await carregarManifold();
    const s = batenteDePonta(m, campos);
    try {
      expect(md.canal).toBeCloseTo(campos.c + 2 * campos.folga, 12);
      const x = [0, APOIO_DO_BATENTE] as const;
      // Onde a tira fica: vazio.
      expect(volumeEm(m, s, x, [-meio, meio], [md.apoio, md.altura + 5])).toBeCloseTo(0, 5);
      // Apoio cheio por baixo, na altura em que a tira fica dentro do passador.
      expect(md.apoio - BASE_DA_POSICAO).toBeCloseTo((campos.tp - campos.t) / 2 - campos.folga, 12);
      expect(volumeEm(m, s, x, [-meio, meio], [md.apoio - 0.1, md.apoio])).toBeCloseTo(
        APOIO_DO_BATENTE * md.canal * 0.1,
        4,
      );
      // Parede cheia atrás da ponta, na altura toda da tira.
      expect(volumeEm(m, s, [-0.5, 0], [-meio, meio], [md.apoio, md.altura])).toBeCloseTo(
        0.5 * md.canal * campos.t,
        4,
      );
      // Guias cheias logo ao lado do canal, dos dois lados.
      for (const y of [[meio, meio + 0.5], [-meio - 0.5, -meio]] as const) {
        expect(volumeEm(m, s, x, y, [md.apoio, md.altura])).toBeCloseTo(
          APOIO_DO_BATENTE * 0.5 * campos.t,
          4,
        );
      }
    } finally {
      s.delete();
    }
  });

  it("abas: furo oblongo no meio de cada uma, atravessando a base, fora do caminho da tira", async () => {
    const m = await carregarManifold();
    const s = batenteDePonta(m, campos);
    try {
      const xc = (APOIO_DO_BATENTE - PAREDE_DO_BATENTE) / 2;
      const ajuste = (OBLONGO_DA_ABA - FURO_DA_ABA) / 2;
      const z = [0, BASE_DA_POSICAO] as const;
      for (const lado of [1, -1]) {
        const yc = lado * md.furo;
        // Miolo do oblongo (retângulo entre os meios círculos): vazio de cima a baixo.
        expect(
          volumeEm(m, s, [xc - ajuste, xc + ajuste], [yc - 1.5, yc + 1.5], [-1, md.altura + 1]),
        ).toBeCloseTo(0, 6);
        // Material em volta do furo: aba inteira menos o furo.
        const y = [yc - ABA_DA_POSICAO / 2, yc + ABA_DA_POSICAO / 2] as const;
        expect(volumeEm(m, s, [-PAREDE_DO_BATENTE, APOIO_DO_BATENTE], y, z)).toBeCloseTo(
          (md.comprimento * ABA_DA_POSICAO - areaDoOblongo()) * BASE_DA_POSICAO,
          3,
        );
        // Acima da aba, nada: a cabeça do parafuso tem lugar.
        expect(volumeEm(m, s, [-10, 40], y, [BASE_DA_POSICAO, md.altura + 5])).toBeCloseTo(0, 6);
        expect(Math.abs(yc) - FURO_DA_ABA / 2).toBeGreaterThan(fora + 3);
      }
    } finally {
      s.delete();
    }
  });
});

const BERCOS: readonly (readonly [string, CamposDoBerco])[] = [
  ["janela padrão", BERCO],
  ["orelha mínima", { c: 40, fw: 0.3, wy: 23.8, tp: 6.2, folga: 0.1, anel: 10, lmax: 100 }],
  ["orelha máxima, tira larga", { c: 250, fw: 0.3, wy: 137.3, tp: 19.6, folga: 0.3, anel: 10, lmax: 400 }],
  ["medidas quebradas", { c: 97.3, fw: 0.35, wy: 54.15, tp: 10.25, folga: 0.25, anel: 12.5, lmax: 233.5 }],
];

describe.each(BERCOS)("bercoDoPassador: %s", (_nome, campos) => {
  const r = medidasDoBerco(campos);
  if (!r.ok) throw new Error(`caso recusado: ${r.motivo}`);
  const md = r.medidas;
  const fora = md.fundo + PAREDE_DA_POSICAO;
  const parede = md.bolso / 2 + PAREDE_DA_POSICAO;
  const zParede = [BASE_DA_POSICAO, md.altura] as const;

  it("malha fechada, peça única, dois furos, sem objeto vivo", async () => {
    await conferirSolido((m) => bercoDoPassador(m, campos), 2);
  });

  it("caixa envolvente e volume calculados à mão", async () => {
    const m = await carregarManifold();
    const s = bercoDoPassador(m, campos);
    try {
      const { min, max } = s.boundingBox();
      expect(min[0]).toBeCloseTo(-md.comprimento / 2, 5);
      expect(max[0]).toBeCloseTo(md.comprimento / 2, 5);
      expect(md.comprimento / 2 - parede).toBeCloseTo(BASE_ALEM_DO_BERCO, 12);
      expect(min[1]).toBeCloseTo(-md.largura / 2, 5);
      expect(max[1]).toBeCloseTo(md.largura / 2, 5);
      expect(min[2]).toBeCloseTo(0, 6);
      expect(max[2]).toBeCloseTo(md.altura, 5);
      const h = md.altura - BASE_DA_POSICAO;
      const base = md.comprimento * md.largura * BASE_DA_POSICAO;
      const furos = 2 * areaDoOblongo() * BASE_DA_POSICAO;
      const bloco = 2 * parede * (fora - md.raiz) * h;
      const bolso = md.bolso * (md.fundo - md.raiz) * h;
      const marca = MARCA_DO_BERCO * PAREDE_DA_POSICAO * (h / 2);
      expect(s.volume()).toBeCloseTo(base - furos + 2 * (bloco - bolso - marca), 2);
    } finally {
      s.delete();
    }
  });

  it("cada orelha tem o seu bolso: vazio do tamanho do anel com folga, três paredes cheias em volta", async () => {
    const m = await carregarManifold();
    const s = bercoDoPassador(m, campos);
    try {
      expect(md.bolso).toBeCloseTo(campos.anel + 2 * campos.folga, 12);
      expect(md.fundo).toBeCloseTo(campos.wy + campos.folga, 12);
      expect(md.altura - BASE_DA_POSICAO).toBeCloseTo(campos.tp, 12);
      const h = campos.tp;
      for (const lado of [1, -1]) {
        const y = (a: number, b: number): Faixa => (lado > 0 ? [a, b] : [-b, -a]);
        const pega = md.fundo - md.raiz;
        // A orelha entra: nada no bolso, do assento para cima.
        expect(
          volumeEm(m, s, [-md.bolso / 2, md.bolso / 2], y(md.raiz, md.fundo), [BASE_DA_POSICAO, md.altura + 5]),
        ).toBeCloseTo(0, 5);
        // Assenta na base.
        expect(
          volumeEm(m, s, [-md.bolso / 2, md.bolso / 2], y(md.raiz, md.fundo), [BASE_DA_POSICAO - 0.1, BASE_DA_POSICAO]),
        ).toBeCloseTo(md.bolso * pega * 0.1, 5);
        // Paredes que travam ao longo da tira, uma de cada lado do anel.
        for (const x of [[md.bolso / 2, md.bolso / 2 + 0.5], [-md.bolso / 2 - 0.5, -md.bolso / 2]] as const) {
          expect(volumeEm(m, s, x, y(md.raiz, md.fundo), zParede)).toBeCloseTo(0.5 * pega * h, 4);
        }
        // Parede de fora, que centra na largura (longe da marca do meio).
        expect(
          volumeEm(m, s, [md.bolso / 2 - 2, md.bolso / 2], y(md.fundo, md.fundo + 0.5), zParede),
        ).toBeCloseTo(2 * 0.5 * h, 4);
        // Marca do meio do anel: fenda de 1 mm na metade de cima da parede de fora.
        expect(
          volumeEm(m, s, [-MARCA_DO_BERCO / 2, MARCA_DO_BERCO / 2], y(md.fundo, fora), [
            BASE_DA_POSICAO + h / 2,
            md.altura,
          ]),
        ).toBeCloseTo(0, 6);
        expect(
          volumeEm(m, s, [-MARCA_DO_BERCO / 2, MARCA_DO_BERCO / 2], y(md.fundo, fora), [
            BASE_DA_POSICAO,
            BASE_DA_POSICAO + h / 2,
          ]),
        ).toBeCloseTo(MARCA_DO_BERCO * PAREDE_DA_POSICAO * (h / 2), 5);
      }
    } finally {
      s.delete();
    }
  });

  it("nada acima da base entre as raízes das orelhas (caminho da tira e das placas) nem sobre as abas", async () => {
    const m = await carregarManifold();
    const s = bercoDoPassador(m, campos);
    try {
      const alto = [BASE_DA_POSICAO, md.altura + 20] as const;
      expect(volumeEm(m, s, [-100, 100], [-md.raiz, md.raiz], alto)).toBeCloseTo(0, 6);
      expect(md.raiz).toBeGreaterThan(campos.c / 2 + campos.fw);
      for (const lado of [1, -1]) {
        const y: Faixa = lado > 0 ? [fora, md.largura / 2] : [-md.largura / 2, -fora];
        expect(volumeEm(m, s, [-100, 100], y, alto)).toBeCloseTo(0, 6);
        expect(md.largura / 2 - fora).toBeCloseTo(ABA_DA_POSICAO, 12);
        // Furo oblongo no meio da aba, alinhado com o meio do anel.
        const ajuste = (OBLONGO_DA_ABA - FURO_DA_ABA) / 2;
        const yc = lado * md.furo;
        expect(
          volumeEm(m, s, [-ajuste, ajuste], [yc - 1.5, yc + 1.5], [-1, md.altura]),
        ).toBeCloseTo(0, 6);
        expect(volumeEm(m, s, [-md.comprimento / 2, md.comprimento / 2], y, [0, BASE_DA_POSICAO])).toBeCloseTo(
          (md.comprimento * ABA_DA_POSICAO - areaDoOblongo()) * BASE_DA_POSICAO,
          3,
        );
      }
    } finally {
      s.delete();
    }
  });
});

describe("gabarito de posição: com o passador de verdade, recusas e variações", () => {
  it("o passador da configuração assenta no berço sem interferência, com a tira livre", async () => {
    const m = await carregarManifold();
    for (const variacao of lerReferenciaDePecas().variacoes) {
      const g = geometriaDaVariacao(variacao);
      if (!rasgosDoPassador(g).ok) continue;
      const r = medidasDoBerco(camposDoBerco(g));
      expect(r.ok, variacao.nome).toBe(true);
      const berco = bercoDoPassador(m, camposDoBerco(g));
      const solto = passador(m, camposDoPassador(g));
      // Passador: X = largura, Y = espessura, Z = eixo. No berço: eixo em X
      // (meio do anel em 0), largura em Y, espessura em Z, assentado na base.
      const girado = solto.transform([
        0, 1, 0, 0,
        0, 0, 1, 0,
        1, 0, 0, 0,
        -g.anel / 2, 0, BASE_DA_POSICAO + g.tp / 2, 1,
      ]);
      const choque = berco.intersect(girado);
      try {
        const caixa = girado.boundingBox();
        expect(caixa.min[2], variacao.nome).toBeCloseTo(BASE_DA_POSICAO, 5);
        expect(caixa.max[1], variacao.nome).toBeCloseTo(g.wy, 5);
        expect(caixa.min[0], variacao.nome).toBeCloseTo(-g.anel / 2, 5);
        expect(choque.volume(), variacao.nome).toBeCloseTo(0, 6);
        // Folga de cada lado do anel e na ponta de cada orelha: a de encaixe.
        if (r.ok) {
          expect(r.medidas.bolso / 2 - g.anel / 2, variacao.nome).toBeCloseTo(g.folga, 9);
          expect(r.medidas.fundo - caixa.max[1], variacao.nome).toBeCloseTo(g.folga, 5);
        }
      } finally {
        berco.delete();
        solto.delete();
        girado.delete();
        choque.delete();
      }
    }
  });

  it("apoio do batente e assento do berço deixam a tira na mesma altura", () => {
    for (const variacao of lerReferenciaDePecas().variacoes) {
      const g = geometriaDaVariacao(variacao);
      const batente = medidasDoBatente(camposDoBatente(g));
      if (!batente.ok) continue;
      // No berço o passador assenta na base; a tira, centrada na luva, fica
      // (tp - t)/2 acima; encostada embaixo, uma folga a menos.
      const centrada = BASE_DA_POSICAO + (g.tp - g.t) / 2;
      expect(centrada - batente.medidas.apoio, variacao.nome).toBeCloseTo(g.folga, 9);
      expect(batente.medidas.apoio, variacao.nome).toBeGreaterThan(BASE_DA_POSICAO);
    }
  });

  it("lança com o motivo quando a configuração não permite, sem deixar objeto vivo", async () => {
    const m = await carregarManifold();
    const contagem = contarVivos(m);
    try {
      expect(() => batenteDePonta(m, { ...BATENTE, lmax: 120 })).toThrow(/batente de ponta: .*não cabe/);
      expect(() => bercoDoPassador(m, { ...BERCO, lmax: 120 })).toThrow(/berço do passador: .*não cabe/);
      expect(() => bercoDoPassador(m, { ...BERCO, wy: 52 })).toThrow(/curta demais/);
      expect(() => batenteDePonta(m, { ...BATENTE, t: Number.NaN })).toThrow(/t deve ser/);
      expect(contagem.vivos()).toBe(0);
    } finally {
      contagem.parar();
    }
  });

  it("as duas peças saem em toda variação da referência, dentro da peça máxima", async () => {
    const m = await carregarManifold();
    const variacoes = lerReferenciaDePecas().variacoes;
    expect(variacoes.length).toBeGreaterThanOrEqual(19);
    for (const variacao of variacoes) {
      const g = geometriaDaVariacao(variacao);
      for (const s of [batenteDePonta(m, camposDoBatente(g)), bercoDoPassador(m, camposDoBerco(g))]) {
        try {
          expect(malhaFechada(malhaParaImprimir(s)), variacao.nome).toBe(true);
          const { min, max } = s.boundingBox();
          expect(max[1] - min[1], variacao.nome).toBeLessThanOrEqual(g.lmax + 1e-6);
          expect(max[0] - min[0], variacao.nome).toBeLessThanOrEqual(g.lmax + 1e-6);
        } finally {
          s.delete();
        }
      }
    }
  });

  it("na lista de gabaritos: dois batentes e um berço por estação, peças que o protocolo aceita", () => {
    const g = geometriaDaVariacao(lerReferenciaDePecas().variacoes[0]!);
    const r = gabaritosDaConfiguracao(g, { apara_forro: 15 });
    expect(r.pecas.find((p) => p.arquivo === "gabarito_batente")).toEqual({
      arquivo: "gabarito_batente",
      quantidade: 2,
    });
    expect(r.pecas.find((p) => p.arquivo === "gabarito_berco")).toEqual({
      arquivo: "gabarito_berco",
      quantidade: g.est.length,
    });
    for (const arquivo of ["gabarito_batente", "gabarito_berco"] as const) {
      const pedida = pedidaDaLista(r.pecas.find((p) => p.arquivo === arquivo)!);
      expect(pedida).toEqual({ peca: arquivo });
      expect(ehPedido({ tipo: "peca", id: 1, ...pedida, config: {} })).toBe(true);
    }
    const estreita = gabaritosDaConfiguracao({ ...g, lmax: 145 }, { apara_forro: 15 });
    expect(estreita.pecas.some((p) => p.arquivo === "gabarito_berco")).toBe(false);
    expect(estreita.recusados.map((x) => x.arquivo)).toContain("gabarito_berco");
  });
});
