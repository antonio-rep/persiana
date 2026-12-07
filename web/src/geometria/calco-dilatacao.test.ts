import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { describe, expect, it } from "vitest";
import { geometriaDaVariacao } from "../../teste/comparacao";
import { lerReferenciaDePecas } from "../../teste/referencia";
import { contarVivos } from "../../teste/vivos";
import { calcoDeDilatacao } from "./calco-dilatacao";
import {
  CABO_DO_CALCO,
  DENTE_ALEM_DA_ABA,
  DENTE_DO_CALCO,
  FOLGA_DO_PINO_NO_CALCO,
  camposDoCalco,
  gabaritosDaConfiguracao,
  medidasDoCalco,
} from "./gabaritos";
import type { CamposDoCalco } from "./gabaritos";
import { malhaFechada, malhaParaImprimir } from "./malha";
import { carregarManifold } from "./manifold";
import { ehPedido } from "./protocolo";
import { pedidaDaLista } from "./segmentos";

/** Calço da folga de dilatação (F4.12, D55). Peça sem referência no gerar.py. */

const PADRAO: CamposDoCalco = { folga_p: 4.762, pino: 8, u_larg: 11, lmax: 280 };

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

describe("medidasDoCalco", () => {
  it("janela padrão: 4,762 mm de espessura, fenda de 9 mm, 51,5 x 19 mm", () => {
    const r = medidasDoCalco(PADRAO);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.medidas.espessura).toBe(4.762);
    expect(r.medidas.fenda).toBeCloseTo(9, 12);
    expect(r.medidas.profundidade).toBeCloseTo(5.5 + 4 + 2, 12);
    expect(r.medidas.comprimento).toBeCloseTo(11.5 + 40, 12);
    expect(r.medidas.largura).toBeCloseTo(19, 12);
  });

  it("recusa quando não cabe na peça máxima, no limite exato", () => {
    expect(medidasDoCalco({ ...PADRAO, lmax: 51.5 }).ok).toBe(true);
    expect(medidasDoCalco({ ...PADRAO, lmax: 51.4 })).toEqual({
      ok: false,
      motivo: "o calço da folga de dilatação não cabe no comprimento máximo de peça da impressora",
    });
  });

  it("lança com campo que não é número positivo, ou pino que não cabe no perfil", () => {
    for (const nome of ["folga_p", "pino", "u_larg", "lmax"] as const) {
      for (const ruim of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, "10", null, undefined]) {
        const campos = { ...PADRAO, [nome]: ruim } as unknown as CamposDoCalco;
        expect(() => medidasDoCalco(campos), `${nome}=${String(ruim)}`).toThrow(
          new RegExp(`calço de dilatação: ${nome} deve ser`),
        );
      }
    }
    expect(() => medidasDoCalco({ ...PADRAO, pino: 10 })).toThrow(/pino deve ser mais fino/);
    expect(medidasDoCalco({ ...PADRAO, pino: 9.9 }).ok).toBe(true);
    const g = geometriaDaVariacao(lerReferenciaDePecas().variacoes[0]!);
    expect(camposDoCalco(g)).toEqual({ folga_p: g.folga_p, pino: g.pino, u_larg: g.u_larg, lmax: g.lmax });
  });
});

const CASOS: readonly (readonly [string, CamposDoCalco])[] = [
  ["janela padrão", PADRAO],
  ["folga mínima, pino fino", { folga_p: 1.6, pino: 3, u_larg: 8, lmax: 100 }],
  ["folga grande, pino grosso", { folga_p: 12.3, pino: 20, u_larg: 30, lmax: 400 }],
  ["medidas quebradas", { folga_p: 3.337, pino: 7.35, u_larg: 12.7, lmax: 233.5 }],
];

describe.each(CASOS)("calcoDeDilatacao: %s", (_nome, campos) => {
  const r = medidasDoCalco(campos);
  if (!r.ok) throw new Error(`caso recusado: ${r.motivo}`);
  const md = r.medidas;
  const z = [0, md.espessura] as const;

  it("malha fechada, peça única, sem furo, sem objeto vivo", async () => {
    const m = await carregarManifold();
    const contagem = contarVivos(m);
    try {
      const s = calcoDeDilatacao(m, campos);
      try {
        expect(s.status()).toBe("NoError");
        expect(malhaFechada(malhaParaImprimir(s))).toBe(true);
        const partes = s.decompose();
        expect(partes).toHaveLength(1);
        for (const parte of partes) parte.delete();
        expect(s.genus()).toBe(0);
      } finally {
        s.delete();
      }
      expect(contagem.criados()).toBeGreaterThan(0);
      expect(contagem.vivos()).toBe(0);
    } finally {
      contagem.parar();
    }
  });

  it("espessura igual a folga_p; caixa envolvente e volume calculados à mão", async () => {
    const m = await carregarManifold();
    const s = calcoDeDilatacao(m, campos);
    try {
      const { min, max } = s.boundingBox();
      expect(min[2]).toBeCloseTo(0, 6);
      // Manifold guarda em precisão simples: 6 casas bastam para a folga.
      expect(max[2]).toBeCloseTo(campos.folga_p, 5);
      expect(md.espessura).toBe(campos.folga_p);
      expect(min[0]).toBeCloseTo(0, 6);
      expect(max[0]).toBeCloseTo(md.comprimento, 5);
      expect(min[1]).toBeCloseTo(-md.largura / 2, 5);
      expect(max[1]).toBeCloseTo(md.largura / 2, 5);
      const placa = md.comprimento * md.largura;
      const fenda = md.profundidade * md.fenda;
      expect(s.volume()).toBeCloseTo((placa - fenda) * md.espessura, 3);
      // Espessura constante: nenhuma parte da peça fica acima nem abaixo da placa.
      expect(volumeEm(m, s, [-5, md.comprimento + 5], [-md.largura, md.largura], [md.espessura, md.espessura + 5])).toBeCloseTo(0, 6);
      // E a placa é cheia em toda a altura, nos dentes e no cabo.
      expect(volumeEm(m, s, [md.profundidade, md.comprimento], [-md.largura / 2, md.largura / 2], z)).toBeCloseTo(
        CABO_DO_CALCO * md.largura * md.espessura,
        3,
      );
    } finally {
      s.delete();
    }
  });

  it("o pino passa na fenda e os dentes apoiam nas duas abas do perfil", async () => {
    const m = await carregarManifold();
    const s = calcoDeDilatacao(m, campos);
    try {
      expect(md.fenda).toBeCloseTo(campos.pino + 2 * FOLGA_DO_PINO_NO_CALCO, 12);
      // Fenda vazia, aberta na ponta, do tamanho declarado.
      expect(volumeEm(m, s, [-1, md.profundidade], [-md.fenda / 2, md.fenda / 2], [-1, md.espessura + 1])).toBeCloseTo(0, 6);
      // Fundo da fenda cheio: é onde o pino encosta.
      expect(volumeEm(m, s, [md.profundidade, md.profundidade + 0.5], [-md.fenda / 2, md.fenda / 2], z)).toBeCloseTo(
        0.5 * md.fenda * md.espessura,
        4,
      );
      // Dois dentes de 5 mm, cheios, um de cada lado.
      for (const y of [[md.fenda / 2, md.largura / 2], [-md.largura / 2, -md.fenda / 2]] as const) {
        expect(y[1] - y[0]).toBeCloseTo(DENTE_DO_CALCO, 12);
        expect(volumeEm(m, s, [0, md.profundidade], y, z)).toBeCloseTo(
          md.profundidade * DENTE_DO_CALCO * md.espessura,
          4,
        );
      }
      // Com o pino no fundo da fenda, o centro dele fica a pino/2 do fundo: os
      // dentes passam 2 mm da aba de lá e cobrem a de cá.
      const centro = md.profundidade - campos.pino / 2;
      expect(centro - campos.u_larg / 2).toBeCloseTo(DENTE_ALEM_DA_ABA, 12);
      expect(md.comprimento - centro).toBeGreaterThan(campos.u_larg / 2);
      // Os dentes começam antes da face de fora do perfil: há aba para apoiar.
      expect(md.fenda / 2).toBeLessThan(campos.u_larg / 2);
      expect(md.largura / 2).toBeGreaterThan(campos.u_larg / 2);
    } finally {
      s.delete();
    }
  });
});

describe("calcoDeDilatacao: recusas, variações e lista", () => {
  it("lança com o motivo quando a configuração não permite, sem deixar objeto vivo", async () => {
    const m = await carregarManifold();
    const contagem = contarVivos(m);
    try {
      expect(() => calcoDeDilatacao(m, { ...PADRAO, lmax: 40 })).toThrow(/calço de dilatação: .*não cabe/);
      expect(() => calcoDeDilatacao(m, { ...PADRAO, pino: 12 })).toThrow(/mais fino que o perfil/);
      expect(() => calcoDeDilatacao(m, { ...PADRAO, folga_p: Number.NaN })).toThrow(/folga_p deve ser/);
      expect(contagem.vivos()).toBe(0);
    } finally {
      contagem.parar();
    }
  });

  it("sai em toda variação da referência com a espessura da folga, e os dentes pegam aba", async () => {
    const m = await carregarManifold();
    const variacoes = lerReferenciaDePecas().variacoes;
    expect(variacoes.length).toBeGreaterThanOrEqual(19);
    for (const variacao of variacoes) {
      const g = geometriaDaVariacao(variacao);
      const r = medidasDoCalco(camposDoCalco(g));
      expect(r.ok, variacao.nome).toBe(true);
      if (!r.ok) continue;
      // A folga é a distância real da ponteira à boca do perfil (D54).
      expect(g.xe - g.boca, variacao.nome).toBeCloseTo(r.medidas.espessura, 9);
      // Apoio em cada aba: da borda da fenda à face de fora do perfil.
      expect((g.u_larg - r.medidas.fenda) / 2, variacao.nome).toBeGreaterThanOrEqual(g.u_par - 0.25 - 1e-9);
      const s = calcoDeDilatacao(m, camposDoCalco(g));
      try {
        expect(malhaFechada(malhaParaImprimir(s)), variacao.nome).toBe(true);
        const { min, max } = s.boundingBox();
        expect(max[2] - min[2], variacao.nome).toBeCloseTo(g.folga_p, 5);
        expect(max[0] - min[0], variacao.nome).toBeLessThanOrEqual(g.lmax + 1e-6);
      } finally {
        s.delete();
      }
    }
  });

  it("na lista de gabaritos: dois calços, peça que o protocolo aceita", () => {
    const g = geometriaDaVariacao(lerReferenciaDePecas().variacoes[0]!);
    const r = gabaritosDaConfiguracao(g, { apara_forro: 15 });
    const item = r.pecas.find((p) => p.arquivo === "calco_dilatacao");
    expect(item).toEqual({ arquivo: "calco_dilatacao", quantidade: 2 });
    const pedida = pedidaDaLista(item!);
    expect(pedida).toEqual({ peca: "calco_dilatacao" });
    expect(ehPedido({ tipo: "peca", id: 1, ...pedida, config: {} })).toBe(true);
  });
});
