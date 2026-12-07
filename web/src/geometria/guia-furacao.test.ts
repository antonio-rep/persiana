import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { describe, expect, it } from "vitest";
import { geometriaDaVariacao } from "../../teste/comparacao";
import { lerReferenciaDePecas } from "../../teste/referencia";
import { contarVivos } from "../../teste/vivos";
import {
  ABA_COBERTA_PELA_GUIA,
  BROCA_PILOTO,
  COMPRIMENTO_DA_GUIA_DO_FUNDO,
  FURO_DAS_ABAS,
  FURO_GUIA,
  GUIA_ALEM_DO_FURO,
  MARCA_DA_GUIA,
  PAREDE_ALEM_DO_FURO,
  PAREDE_DA_GUIA,
  PLACA_DA_GUIA,
  TAMPA_DA_GUIA,
  camposDaGuiaDasAbas,
  camposDaGuiaDoFundo,
  gabaritosDaConfiguracao,
  medidasDaGuiaDasAbas,
  medidasDaGuiaDoFundo,
} from "./gabaritos";
import type { CamposDaGuiaDasAbas, CamposDaGuiaDoFundo } from "./gabaritos";
import { guiaDoFuroDasAbas, guiaDoFuroDoFundo } from "./guia-furacao";
import { malhaFechada, malhaParaImprimir } from "./malha";
import { carregarManifold } from "./manifold";
import { SEGMENTOS, construir, perfilU, prisma, EIXO_X } from "./primitivas";
import { ehPedido } from "./protocolo";
import { pedidaDaLista } from "./segmentos";

/** Guias de furação do perfil U: fundo e abas (F4.11, D53). Sem referência no gerar.py. */

const FUNDO: CamposDaGuiaDoFundo = { u_larg: 11, u_alt: 22, folga: 0.2, lmax: 280 };
const ABAS: CamposDaGuiaDasAbas = {
  u_larg: 11,
  u_alt: 22,
  u_par: 1,
  folga: 0.2,
  tr_alt: 46,
  z_lingua: 34,
  tr_lingua: 10,
  tr_folga_ponta: 0.5,
  lmax: 280,
};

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

/** Área do furo-guia como a primitiva o desenha: polígono de 48 lados inscrito. */
function areaDoFuroGuia(): number {
  const r = FURO_GUIA / 2;
  return (SEGMENTOS / 2) * r * r * Math.sin((2 * Math.PI) / SEGMENTOS);
}

/** Lado do maior quadrado que cabe com certeza no furo-guia (dentro do apótema). */
const MIOLO = (FURO_GUIA / 2) * Math.cos(Math.PI / SEGMENTOS) * Math.SQRT1_2 * 0.999;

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

describe("medidasDaGuiaDoFundo", () => {
  it("perfil 11 x 22: sela de 11,4 mm, 19,4 mm de largura, 20 mm de altura", () => {
    const r = medidasDaGuiaDoFundo(FUNDO);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.medidas.canal).toBeCloseTo(11.4, 12);
    expect(r.medidas.largura).toBeCloseTo(19.4, 12);
    expect(r.medidas.comprimento).toBe(40);
    expect(r.medidas.altura).toBe(PLACA_DA_GUIA + ABA_COBERTA_PELA_GUIA);
  });

  it("perfil baixo: as paredes não passam da borda das abas", () => {
    const r = medidasDaGuiaDoFundo({ ...FUNDO, u_alt: 9 });
    expect(r.ok && r.medidas.altura).toBe(PLACA_DA_GUIA + 9);
  });

  it("recusa quando não cabe na peça máxima, no limite exato", () => {
    expect(medidasDaGuiaDoFundo({ ...FUNDO, lmax: 40 }).ok).toBe(true);
    expect(medidasDaGuiaDoFundo({ ...FUNDO, lmax: 39.9 })).toEqual({
      ok: false,
      motivo: "a guia do furo do fundo não cabe no comprimento máximo de peça da impressora",
    });
    expect(medidasDaGuiaDoFundo({ ...FUNDO, u_larg: 60, lmax: 68.4 }).ok).toBe(true);
    expect(medidasDaGuiaDoFundo({ ...FUNDO, u_larg: 60, lmax: 68.3 }).ok).toBe(false);
  });

  it("lança com campo que não é número positivo", () => {
    for (const nome of ["u_larg", "u_alt", "folga", "lmax"] as const) {
      for (const ruim of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, "10", null, undefined]) {
        const campos = { ...FUNDO, [nome]: ruim } as unknown as CamposDaGuiaDoFundo;
        expect(() => medidasDaGuiaDoFundo(campos), `${nome}=${String(ruim)}`).toThrow(
          new RegExp(`guia do furo do fundo: ${nome} deve ser`),
        );
      }
    }
  });
});

describe("medidasDaGuiaDasAbas", () => {
  it("janela padrão: furo a 29 mm da ponta e a 4,5 mm da borda da aba", () => {
    const r = medidasDaGuiaDasAbas(ABAS);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.medidas.daPonta).toBeCloseTo(46 - 17, 12);
    expect(r.medidas.daBorda).toBeCloseTo(4.5, 12);
    expect(r.medidas.zDoFuro).toBeCloseTo(8 + 22 - 4.5, 12);
    expect(r.medidas.altura).toBeCloseTo(25.5 + 1.65 + 4, 12);
    expect(r.medidas.comprimento).toBeCloseTo(4 + 29 + 12, 12);
    expect(r.medidas.canal).toBeCloseTo(11.4, 12);
    expect(r.medidas.largura).toBeCloseTo(19.4, 12);
  });

  it("o furo é o do parafuso da língua: mesma altura e mesma profundidade que a travessa pede", () => {
    for (const variacao of lerReferenciaDePecas().variacoes) {
      const g = geometriaDaVariacao(variacao);
      const r = medidasDaGuiaDasAbas(camposDaGuiaDasAbas(g));
      expect(r.ok, variacao.nome).toBe(true);
      if (!r.ok) continue;
      // Altura: a travessa fica de z_tr a Hg; o furo da língua, a z_lingua/2 da base dela.
      const zDoFuro = g.z_tr + g.z_lingua / 2;
      expect(g.Hg - zDoFuro, variacao.nome).toBeCloseTo(r.medidas.daPonta, 9);
      // Profundidade: meio da língua, com a ponta da travessa a tr_folga_ponta da boca.
      expect(r.medidas.daBorda, variacao.nome).toBeCloseTo(g.tr_lingua / 2 - g.tr_folga_ponta, 12);
      // O furo final de 4,5 mm fica inteiro na aba, longe da borda e do fundo do canal.
      expect(r.medidas.daBorda - FURO_DAS_ABAS / 2, variacao.nome).toBeGreaterThanOrEqual(1);
      expect(r.medidas.daBorda + FURO_DAS_ABAS / 2, variacao.nome).toBeLessThanOrEqual(g.canal - 1);
    }
  });

  it.each([
    ["língua curta: furo perto demais da borda da aba", { ...ABAS, tr_lingua: 7.4 }, /não cabe na aba/],
    ["língua de 7,5 mm: no limite, aceita", { ...ABAS, tr_lingua: 7.5 }, undefined],
    ["perfil raso: furo chegaria ao fundo do canal", { ...ABAS, u_alt: 8.7 }, /não cabe na aba/],
    ["perfil de 8,75 mm: no limite, aceita", { ...ABAS, u_alt: 8.75 }, undefined],
    ["furo perto demais da ponta", { ...ABAS, tr_alt: 20, z_lingua: 34 }, /não cabe na aba/],
    ["não cabe na impressora", { ...ABAS, lmax: 44.9 }, /não cabe no comprimento máximo/],
    ["cabe justo", { ...ABAS, lmax: 45 }, undefined],
  ] as const)("%s", (_nome, campos, motivo) => {
    const r = medidasDaGuiaDasAbas(campos);
    if (motivo === undefined) {
      expect(r.ok).toBe(true);
    } else {
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.motivo).toMatch(motivo);
    }
  });

  it("lança com campo que não é número positivo", () => {
    const nomes = [
      "u_larg",
      "u_alt",
      "u_par",
      "folga",
      "tr_alt",
      "z_lingua",
      "tr_lingua",
      "tr_folga_ponta",
      "lmax",
    ] as const;
    for (const nome of nomes) {
      for (const ruim of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, "10", null, undefined]) {
        const campos = { ...ABAS, [nome]: ruim } as unknown as CamposDaGuiaDasAbas;
        expect(() => medidasDaGuiaDasAbas(campos), `${nome}=${String(ruim)}`).toThrow(
          new RegExp(`guia do furo das abas: ${nome} deve ser`),
        );
      }
    }
    const g = geometriaDaVariacao(lerReferenciaDePecas().variacoes[0]!);
    expect(Object.keys(camposDaGuiaDasAbas(g)).sort()).toEqual([...nomes].sort());
    expect(Object.keys(camposDaGuiaDoFundo(g)).sort()).toEqual(["folga", "lmax", "u_alt", "u_larg"]);
  });
});

const FUNDOS: readonly (readonly [string, CamposDaGuiaDoFundo])[] = [
  ["perfil 11 x 22", FUNDO],
  ["perfil estreito e baixo", { u_larg: 8, u_alt: 9, folga: 0.1, lmax: 100 }],
  ["perfil largo e alto", { u_larg: 30, u_alt: 60, folga: 0.3, lmax: 400 }],
  ["medidas quebradas", { u_larg: 12.7, u_alt: 19.05, folga: 0.25, lmax: 233.5 }],
];

describe.each(FUNDOS)("guiaDoFuroDoFundo: %s", (_nome, campos) => {
  const r = medidasDaGuiaDoFundo(campos);
  if (!r.ok) throw new Error(`caso recusado: ${r.motivo}`);
  const md = r.medidas;
  const meio = COMPRIMENTO_DA_GUIA_DO_FUNDO / 2;

  it("malha fechada, peça única, um furo, sem objeto vivo", async () => {
    await conferirSolido((m) => guiaDoFuroDoFundo(m, campos), 1);
  });

  it("caixa envolvente e volume calculados à mão", async () => {
    const m = await carregarManifold();
    const s = guiaDoFuroDoFundo(m, campos);
    try {
      const { min, max } = s.boundingBox();
      expect(min[0]).toBeCloseTo(0, 6);
      expect(max[0]).toBeCloseTo(md.comprimento, 6);
      expect(min[1]).toBeCloseTo(-md.largura / 2, 5);
      expect(max[1]).toBeCloseTo(md.largura / 2, 5);
      expect(min[2]).toBeCloseTo(0, 6);
      expect(max[2]).toBeCloseTo(md.altura, 5);
      const bloco = md.comprimento * md.largura * md.altura;
      const sela = md.comprimento * md.canal * (md.altura - PLACA_DA_GUIA);
      const furo = areaDoFuroGuia() * PLACA_DA_GUIA;
      const marcas = 2 * MARCA_DA_GUIA * MARCA_DA_GUIA * md.altura;
      expect(s.volume()).toBeCloseTo(bloco - sela - furo - marcas, 3);
    } finally {
      s.delete();
    }
  });

  it("o perfil entra com a folga de encaixe e o furo-guia fica no centro da largura", async () => {
    const m = await carregarManifold();
    const s = guiaDoFuroDoFundo(m, campos);
    try {
      expect(md.canal).toBeCloseTo(campos.u_larg + 2 * campos.folga, 12);
      const h = md.altura - PLACA_DA_GUIA;
      // Sela vazia de ponta a ponta: o bloco corre pelo perfil.
      expect(volumeEm(m, s, [-5, 45], [-md.canal / 2, md.canal / 2], [PLACA_DA_GUIA, md.altura + 5])).toBeCloseTo(0, 6);
      // Paredes cheias logo ao lado, dos dois lados (fora da faixa das marcas).
      for (const y of [[md.canal / 2, md.canal / 2 + 0.5], [-md.canal / 2 - 0.5, -md.canal / 2]] as const) {
        expect(volumeEm(m, s, [0, meio - 1], y, [PLACA_DA_GUIA, md.altura])).toBeCloseTo((meio - 1) * 0.5 * h, 5);
      }
      // Furo-guia: miolo vazio em toda a placa, centrado em Y = 0 e no meio do comprimento.
      expect(
        volumeEm(m, s, [meio - MIOLO, meio + MIOLO], [-MIOLO, MIOLO], [-1, PLACA_DA_GUIA + 1]),
      ).toBeCloseTo(0, 7);
      // Simetria do furo: o que sobra de material é igual dos dois lados do centro, em Y e em X.
      const z = [0, PLACA_DA_GUIA] as const;
      const raio = FURO_GUIA / 2 + 1;
      const direita = volumeEm(m, s, [meio - raio, meio + raio], [0, raio], z);
      const esquerda = volumeEm(m, s, [meio - raio, meio + raio], [-raio, 0], z);
      expect(direita).toBeCloseTo(esquerda, 6);
      expect(direita).toBeCloseTo((2 * raio * raio - areaDoFuroGuia() / 2) * PLACA_DA_GUIA, 5);
      const antes = volumeEm(m, s, [meio - raio, meio], [-raio, raio], z);
      const depois = volumeEm(m, s, [meio, meio + raio], [-raio, raio], z);
      expect(antes).toBeCloseTo(depois, 6);
      // O furo passa a broca piloto e é menor que o furo final.
      expect(FURO_GUIA).toBeGreaterThan(BROCA_PILOTO);
      expect(FURO_GUIA).toBeLessThan(3.5);
    } finally {
      s.delete();
    }
  });

  it("fendas de alinhamento nas duas faces de fora, na linha do furo", async () => {
    const m = await carregarManifold();
    const s = guiaDoFuroDoFundo(m, campos);
    try {
      const x = [meio - MARCA_DA_GUIA / 2, meio + MARCA_DA_GUIA / 2] as const;
      for (const lado of [1, -1]) {
        const fora = (lado * md.largura) / 2;
        const y: Faixa = lado > 0 ? [fora - MARCA_DA_GUIA, fora] : [fora, fora + MARCA_DA_GUIA];
        expect(volumeEm(m, s, x, y, [-1, md.altura + 1])).toBeCloseTo(0, 7);
        // Ao lado da fenda a parede está inteira; a fenda não atravessa a parede.
        expect(volumeEm(m, s, [x[1], x[1] + 1], y, [0, md.altura])).toBeCloseTo(MARCA_DA_GUIA * md.altura, 5);
        const resto: Faixa =
          lado > 0 ? [md.canal / 2, fora - MARCA_DA_GUIA] : [fora + MARCA_DA_GUIA, -md.canal / 2];
        expect(volumeEm(m, s, x, resto, [PLACA_DA_GUIA, md.altura])).toBeCloseTo(
          MARCA_DA_GUIA * (PAREDE_DA_GUIA - MARCA_DA_GUIA) * (md.altura - PLACA_DA_GUIA),
          5,
        );
      }
    } finally {
      s.delete();
    }
  });
});

const DAS_ABAS: readonly (readonly [string, CamposDaGuiaDasAbas])[] = [
  ["janela padrão", ABAS],
  ["travessa baixa, perfil estreito", { ...ABAS, u_larg: 8, u_alt: 14, u_par: 0.8, tr_alt: 30, z_lingua: 18, folga: 0.1, lmax: 100 }],
  ["travessa alta, perfil grande", { ...ABAS, u_larg: 30, u_alt: 60, u_par: 3, tr_alt: 100, z_lingua: 88, folga: 0.3, lmax: 400 }],
  ["medidas quebradas", { ...ABAS, u_larg: 12.7, u_alt: 19.05, u_par: 1.59, tr_alt: 47.3, z_lingua: 35.3, folga: 0.25 }],
];

describe.each(DAS_ABAS)("guiaDoFuroDasAbas: %s", (_nome, campos) => {
  const r = medidasDaGuiaDasAbas(campos);
  if (!r.ok) throw new Error(`caso recusado: ${r.motivo}`);
  const md = r.medidas;
  const x1 = md.comprimento - TAMPA_DA_GUIA;

  it("malha fechada, peça única, um furo em cada parede, sem objeto vivo", async () => {
    await conferirSolido((m) => guiaDoFuroDasAbas(m, campos), 2);
  });

  it("caixa envolvente e volume calculados à mão", async () => {
    const m = await carregarManifold();
    const s = guiaDoFuroDasAbas(m, campos);
    try {
      const { min, max } = s.boundingBox();
      expect(min[0]).toBeCloseTo(-TAMPA_DA_GUIA, 6);
      expect(max[0]).toBeCloseTo(x1, 5);
      expect(x1).toBeCloseTo(md.daPonta + GUIA_ALEM_DO_FURO, 12);
      expect(min[1]).toBeCloseTo(-md.largura / 2, 5);
      expect(max[1]).toBeCloseTo(md.largura / 2, 5);
      expect(min[2]).toBeCloseTo(0, 6);
      expect(max[2]).toBeCloseTo(md.altura, 5);
      expect(md.altura - md.zDoFuro - FURO_GUIA / 2).toBeCloseTo(PAREDE_ALEM_DO_FURO, 12);
      const bloco = md.comprimento * md.largura * md.altura;
      const sela = x1 * md.canal * (md.altura - PLACA_DA_GUIA);
      const furos = 2 * areaDoFuroGuia() * PAREDE_DA_GUIA;
      expect(s.volume()).toBeCloseTo(bloco - sela - furos, 3);
    } finally {
      s.delete();
    }
  });

  it("tampa na ponta, sela com a folga de encaixe, furo-guia na cota das duas abas", async () => {
    const m = await carregarManifold();
    const s = guiaDoFuroDasAbas(m, campos);
    try {
      expect(md.canal).toBeCloseTo(campos.u_larg + 2 * campos.folga, 12);
      const dentro = [-md.canal / 2, md.canal / 2] as const;
      // O perfil entra pela ponta aberta e para na tampa.
      expect(volumeEm(m, s, [0, x1 + 5], dentro, [PLACA_DA_GUIA, md.altura + 5])).toBeCloseTo(0, 6);
      expect(volumeEm(m, s, [-0.5, 0], dentro, [PLACA_DA_GUIA, md.altura])).toBeCloseTo(
        0.5 * md.canal * (md.altura - PLACA_DA_GUIA),
        5,
      );
      // Costas do perfil na placa (Z = 8); borda das abas em Z = 8 + u_alt: o furo fica a daBorda dela.
      expect(PLACA_DA_GUIA + campos.u_alt - md.zDoFuro).toBeCloseTo(md.daBorda, 12);
      for (const lado of [1, -1]) {
        const y: Faixa = lado > 0 ? [md.canal / 2, md.largura / 2] : [-md.largura / 2, -md.canal / 2];
        // Miolo do furo vazio na parede inteira, centrado em X = daPonta e Z = zDoFuro.
        expect(
          volumeEm(m, s, [md.daPonta - MIOLO, md.daPonta + MIOLO], [y[0] - 1, y[1] + 1], [
            md.zDoFuro - MIOLO,
            md.zDoFuro + MIOLO,
          ]),
        ).toBeCloseTo(0, 7);
        // Em volta do furo, parede cheia menos o polígono; igual antes e depois, acima e abaixo.
        const raio = FURO_GUIA / 2 + 1;
        const z = [md.zDoFuro - raio, md.zDoFuro + raio] as const;
        const antes = volumeEm(m, s, [md.daPonta - raio, md.daPonta], y, z);
        const depois = volumeEm(m, s, [md.daPonta, md.daPonta + raio], y, z);
        expect(antes).toBeCloseTo(depois, 6);
        expect(antes + depois).toBeCloseTo((4 * raio * raio - areaDoFuroGuia()) * PAREDE_DA_GUIA, 5);
        const abaixo = volumeEm(m, s, [md.daPonta - raio, md.daPonta + raio], y, [z[0], md.zDoFuro]);
        const acima = volumeEm(m, s, [md.daPonta - raio, md.daPonta + raio], y, [md.zDoFuro, z[1]]);
        expect(abaixo).toBeCloseTo(acima, 6);
      }
    } finally {
      s.delete();
    }
  });

  it("um perfil U com as medidas da configuração entra sem interferência, e o furo cai dentro da aba", async () => {
    const m = await carregarManifold();
    const guia = guiaDoFuroDasAbas(m, campos);
    // Perfil deitado como no uso da guia: costas na placa (Z = 8), boca para cima, ponta na tampa.
    const perfil = construir((e) => {
      const u = prisma(m, e, perfilU(campos.u_larg, campos.u_alt, campos.u_par, campos.u_par), 0, 200, EIXO_X);
      return e.guardar(u.translate([0, 0, PLACA_DA_GUIA]));
    });
    const choque = guia.intersect(perfil);
    try {
      const caixa = perfil.boundingBox();
      expect(caixa.min[2]).toBeCloseTo(PLACA_DA_GUIA, 6);
      expect(caixa.max[2]).toBeCloseTo(PLACA_DA_GUIA + campos.u_alt, 6);
      expect(caixa.max[1]).toBeCloseTo(campos.u_larg / 2, 6);
      expect(choque.volume()).toBeCloseTo(0, 6);
      // No ponto do furo há aba de alumínio dos dois lados, e canal livre no meio.
      const x = [md.daPonta - 0.2, md.daPonta + 0.2] as const;
      const z = [md.zDoFuro - 0.2, md.zDoFuro + 0.2] as const;
      const meioCanal = campos.u_larg / 2 - campos.u_par;
      expect(volumeEm(m, perfil, x, [meioCanal, campos.u_larg / 2], z)).toBeCloseTo(0.4 * 0.4 * campos.u_par, 6);
      expect(volumeEm(m, perfil, x, [-campos.u_larg / 2, -meioCanal], z)).toBeCloseTo(0.4 * 0.4 * campos.u_par, 6);
      expect(volumeEm(m, perfil, x, [-meioCanal, meioCanal], z)).toBeCloseTo(0, 7);
    } finally {
      guia.delete();
      perfil.delete();
      choque.delete();
    }
  });
});

describe("guias de furação: recusas, variações e lista", () => {
  it("lançam com o motivo quando a configuração não permite, sem deixar objeto vivo", async () => {
    const m = await carregarManifold();
    const contagem = contarVivos(m);
    try {
      expect(() => guiaDoFuroDoFundo(m, { ...FUNDO, lmax: 30 })).toThrow(/guia do furo do fundo: .*não cabe/);
      expect(() => guiaDoFuroDasAbas(m, { ...ABAS, lmax: 30 })).toThrow(/guia do furo das abas: .*não cabe/);
      expect(() => guiaDoFuroDasAbas(m, { ...ABAS, tr_lingua: 6 })).toThrow(/não cabe na aba/);
      expect(() => guiaDoFuroDoFundo(m, { ...FUNDO, u_larg: Number.NaN })).toThrow(/u_larg deve ser/);
      expect(contagem.vivos()).toBe(0);
    } finally {
      contagem.parar();
    }
  });

  it("as duas saem em toda variação da referência, dentro da peça máxima", async () => {
    const m = await carregarManifold();
    const variacoes = lerReferenciaDePecas().variacoes;
    expect(variacoes.length).toBeGreaterThanOrEqual(19);
    for (const variacao of variacoes) {
      const g = geometriaDaVariacao(variacao);
      for (const s of [
        guiaDoFuroDoFundo(m, camposDaGuiaDoFundo(g)),
        guiaDoFuroDasAbas(m, camposDaGuiaDasAbas(g)),
      ]) {
        try {
          expect(malhaFechada(malhaParaImprimir(s)), variacao.nome).toBe(true);
          const { min, max } = s.boundingBox();
          for (const eixo of [0, 1, 2]) {
            expect(max[eixo]! - min[eixo]!, variacao.nome).toBeLessThanOrEqual(g.lmax + 1e-6);
          }
        } finally {
          s.delete();
        }
      }
    }
  });

  it("na lista de gabaritos: uma de cada, peças que o protocolo aceita", () => {
    const g = geometriaDaVariacao(lerReferenciaDePecas().variacoes[0]!);
    const r = gabaritosDaConfiguracao(g, { apara_forro: 15 });
    for (const arquivo of ["guia_furo_fundo", "guia_furo_aba"] as const) {
      const item = r.pecas.find((p) => p.arquivo === arquivo);
      expect(item).toEqual({ arquivo, quantidade: 1 });
      const pedida = pedidaDaLista(item!);
      expect(pedida).toEqual({ peca: arquivo });
      expect(ehPedido({ tipo: "peca", id: 1, ...pedida, config: {} })).toBe(true);
    }
    const curta = gabaritosDaConfiguracao({ ...g, tr_lingua: 6 }, { apara_forro: 15 });
    expect(curta.pecas.some((p) => p.arquivo === "guia_furo_aba")).toBe(false);
    expect(curta.recusados).toEqual([
      {
        arquivo: "guia_furo_aba",
        motivo: "o furo do parafuso da língua da travessa não cabe na aba do perfil U",
      },
    ]);
  });
});
