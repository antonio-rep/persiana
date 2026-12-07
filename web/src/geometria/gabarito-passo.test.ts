import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { describe, expect, it } from "vitest";
import { geometriaDaVariacao } from "../../teste/comparacao";
import { lerReferenciaDePecas } from "../../teste/referencia";
import { contarVivos } from "../../teste/vivos";
import { gabaritoDePasso } from "./gabarito-passo";
import {
  DENTE_ALEM_DA_ORELHA,
  ESPESSURA_DO_PENTE,
  LOMBADA_DO_PENTE,
  PONTA_DO_PENTE,
  camposDoGabaritoDePasso,
  gabaritosDaConfiguracao,
  medidasDoGabaritoDePasso,
} from "./gabaritos";
import type { CamposDoGabaritoDePasso } from "./gabaritos";
import { malhaFechada, malhaParaImprimir } from "./malha";
import { carregarManifold } from "./manifold";
import { ehPedido } from "./protocolo";
import { pedidaDaLista } from "./segmentos";

/** Gabarito de passo dos cordões de espaçamento (F4.9, D51). Peça sem referência no gerar.py. */

const PADRAO: CamposDoGabaritoDePasso = { passo: 66.5, tp: 10, folga: 0.2, orelha: 5, lmax: 280 };

function volumeEm(
  m: ManifoldToplevel,
  s: Manifold,
  x: readonly [number, number],
  y: readonly [number, number],
  z: readonly [number, number],
): number {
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

const CASOS: readonly (readonly [string, CamposDoGabaritoDePasso])[] = [
  ["janela padrão", PADRAO],
  ["passo curto, muitos assentos", { passo: 20, tp: 8, folga: 0.1, orelha: 3, lmax: 280 }],
  ["só dois assentos", { passo: 80, tp: 12, folga: 0.3, orelha: 6, lmax: 110 }],
  ["dente no mínimo", { passo: 12.4, tp: 10, folga: 0.2, orelha: 5, lmax: 150 }],
  ["medidas quebradas", { passo: 66.50788393199063, tp: 10.3, folga: 0.25, orelha: 4.5, lmax: 233.5 }],
];

describe("medidasDoGabaritoDePasso", () => {
  it("janela padrão: quatro assentos a 66,5 mm, 218 mm de comprimento", () => {
    const r = medidasDoGabaritoDePasso(PADRAO);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.medidas.assentos).toBe(4);
    expect(r.medidas.assento).toBeCloseTo(10.4, 12);
    expect(r.medidas.dente).toBeCloseTo(56.1, 12);
    expect(r.medidas.comprimento).toBeCloseTo(3 * 66.5 + 10.4 + 8, 9);
    expect(r.medidas.profundidade).toBe(9);
    expect(r.medidas.largura).toBe(17);
    expect(r.medidas.inicios).toEqual([4, 70.5, 137, 203.5]);
  });

  it("assentos vizinhos ficam exatamente a um passo, e o pente nunca passa da peça máxima", () => {
    for (const passo of [12.5, 20, 33.3, 66.50788393199063, 90, 131]) {
      for (const lmax of [100, 150, 280, 400, 1000]) {
        const r = medidasDoGabaritoDePasso({ ...PADRAO, passo, lmax });
        if (!r.ok) continue;
        const { inicios, assentos, comprimento, assento } = r.medidas;
        expect(inicios).toHaveLength(assentos);
        expect(assentos).toBeGreaterThanOrEqual(2);
        for (let i = 1; i < inicios.length; i++) {
          expect(inicios[i]! - inicios[i - 1]!).toBeCloseTo(passo, 9);
        }
        expect(comprimento).toBeLessThanOrEqual(lmax + 1e-9);
        // Mais um assento não caberia.
        expect(comprimento + passo).toBeGreaterThan(lmax);
        expect(inicios.at(-1)! + assento + PONTA_DO_PENTE).toBeCloseTo(comprimento, 9);
      }
    }
  });

  it.each([
    ["passo grande para a impressora", { ...PADRAO, passo: 95, lmax: 100 }, /dois assentos/],
    ["dois assentos justos cabem", { ...PADRAO, passo: 81.6, lmax: 100 }, undefined],
    ["um centésimo a mais não cabe", { ...PADRAO, passo: 81.61, lmax: 100 }, /dois assentos/],
    ["lâminas juntas demais", { ...PADRAO, passo: 12.3 }, /juntas demais/],
    ["dente de 2 mm: aceito", { ...PADRAO, passo: 12.4 }, undefined],
    ["peça máxima menor que um assento", { ...PADRAO, tp: 200, passo: 300, lmax: 100 }, /dois assentos/],
  ] as const)("%s", (_nome, campos, motivo) => {
    const r = medidasDoGabaritoDePasso(campos);
    if (motivo === undefined) {
      expect(r.ok).toBe(true);
    } else {
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.motivo).toMatch(motivo);
    }
  });

  it("recusa o que não é número finito e positivo", () => {
    for (const nome of ["passo", "tp", "folga", "orelha", "lmax"] as const) {
      for (const ruim of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, "10", null, undefined]) {
        const campos = { ...PADRAO, [nome]: ruim } as unknown as CamposDoGabaritoDePasso;
        expect(() => medidasDoGabaritoDePasso(campos), `${nome}=${String(ruim)}`).toThrow(
          new RegExp(`${nome} deve ser`),
        );
      }
    }
  });

  it("camposDoGabaritoDePasso pega só o que usa de g", () => {
    const g = geometriaDaVariacao(lerReferenciaDePecas().variacoes[0]!);
    expect(camposDoGabaritoDePasso(g)).toEqual({
      passo: g.passo,
      tp: g.tp,
      folga: g.folga,
      orelha: g.orelha,
      lmax: g.lmax,
    });
  });
});

describe.each(CASOS)("gabaritoDePasso: %s", (_nome, campos) => {
  const r = medidasDoGabaritoDePasso(campos);
  if (!r.ok) throw new Error(`caso recusado: ${r.motivo}`);
  const md = r.medidas;
  const z = [0, ESPESSURA_DO_PENTE] as const;

  it("malha fechada, peça única, sem furo, sem objeto vivo", async () => {
    const m = await carregarManifold();
    const contagem = contarVivos(m);
    try {
      const s = gabaritoDePasso(m, campos);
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

  it("caixa envolvente e volume calculados à mão", async () => {
    const m = await carregarManifold();
    const s = gabaritoDePasso(m, campos);
    try {
      const { min, max } = s.boundingBox();
      expect(min[0]).toBeCloseTo(0, 6);
      expect(max[0]).toBeCloseTo(md.comprimento, 5);
      expect(min[1]).toBeCloseTo(-LOMBADA_DO_PENTE, 6);
      expect(max[1]).toBeCloseTo(campos.orelha + DENTE_ALEM_DA_ORELHA, 6);
      expect(min[2]).toBeCloseTo(0, 6);
      expect(max[2]).toBeCloseTo(ESPESSURA_DO_PENTE, 6);
      const lombada = md.comprimento * LOMBADA_DO_PENTE;
      const dentes = (md.comprimento - md.assentos * md.assento) * md.profundidade;
      expect(s.volume()).toBeCloseTo((lombada + dentes) * ESPESSURA_DO_PENTE, 3);
    } finally {
      s.delete();
    }
  });

  it("cada assento: vazio do tamanho do anel com folga, com fundo na lombada e dente cheio dos dois lados", async () => {
    const m = await carregarManifold();
    const s = gabaritoDePasso(m, campos);
    try {
      const y = [0, md.profundidade] as const;
      expect(md.assento).toBeCloseTo(campos.tp + 2 * campos.folga, 12);
      for (const inicio of md.inicios) {
        const fim = inicio + md.assento;
        // O anel entra: nada no assento.
        expect(volumeEm(m, s, [inicio, fim], y, z)).toBeCloseTo(0, 5);
        // Encosta no fundo: lombada cheia atrás.
        expect(volumeEm(m, s, [inicio, fim], [-1, 0], z)).toBeCloseTo(
          md.assento * ESPESSURA_DO_PENTE,
          4,
        );
        // Dente cheio logo antes e logo depois: a abertura é a declarada.
        const lasca = 0.5 * md.profundidade * ESPESSURA_DO_PENTE;
        expect(volumeEm(m, s, [inicio - 0.5, inicio], y, z)).toBeCloseTo(lasca, 4);
        expect(volumeEm(m, s, [fim, fim + 0.5], y, z)).toBeCloseTo(lasca, 4);
      }
    } finally {
      s.delete();
    }
  });

  it("o passo medido na peça, de assento a assento, é o da configuração", async () => {
    const m = await carregarManifold();
    const s = gabaritoDePasso(m, campos);
    try {
      // Sonda fina na face de trás de cada assento, deslocada de um passo: sempre vazia.
      for (let i = 0; i < md.assentos; i++) {
        const x = PONTA_DO_PENTE + i * campos.passo;
        expect(volumeEm(m, s, [x, x + 0.01], [0, md.profundidade], z)).toBeCloseTo(0, 6);
        expect(volumeEm(m, s, [x - 0.01, x], [0, md.profundidade], z)).toBeCloseTo(
          0.01 * md.profundidade * ESPESSURA_DO_PENTE,
          6,
        );
      }
    } finally {
      s.delete();
    }
  });
});

describe("gabaritoDePasso: recusas e variações", () => {
  it("lança com o motivo quando a configuração não permite, sem deixar objeto vivo", async () => {
    const m = await carregarManifold();
    const contagem = contarVivos(m);
    try {
      expect(() => gabaritoDePasso(m, { ...PADRAO, passo: 95, lmax: 100 })).toThrow(
        /gabarito de passo: .*dois assentos/,
      );
      expect(() => gabaritoDePasso(m, { ...PADRAO, passo: 12 })).toThrow(/juntas demais/);
      expect(() => gabaritoDePasso(m, { ...PADRAO, tp: Number.NaN })).toThrow(/tp deve ser/);
      expect(contagem.vivos()).toBe(0);
    } finally {
      contagem.parar();
    }
  });

  it("sai em toda variação da referência de peças, dentro da peça máxima, com pelo menos dois assentos", async () => {
    const m = await carregarManifold();
    const variacoes = lerReferenciaDePecas().variacoes;
    expect(variacoes.length).toBeGreaterThanOrEqual(19);
    for (const variacao of variacoes) {
      const g = geometriaDaVariacao(variacao);
      const r = medidasDoGabaritoDePasso(camposDoGabaritoDePasso(g));
      expect(r.ok, variacao.nome).toBe(true);
      if (!r.ok) continue;
      expect(r.medidas.assentos, variacao.nome).toBeGreaterThanOrEqual(2);
      const s = gabaritoDePasso(m, camposDoGabaritoDePasso(g));
      try {
        expect(malhaFechada(malhaParaImprimir(s)), variacao.nome).toBe(true);
        const { min, max } = s.boundingBox();
        expect(max[0] - min[0], variacao.nome).toBeLessThanOrEqual(g.lmax + 1e-6);
      } finally {
        s.delete();
      }
    }
  });

  it("na lista de gabaritos: dois pentes, peça que o protocolo aceita", () => {
    const g = geometriaDaVariacao(lerReferenciaDePecas().variacoes[0]!);
    const r = gabaritosDaConfiguracao(g, { apara_forro: 15 });
    const pente = r.pecas.find((p) => p.arquivo === "gabarito_passo");
    expect(pente).toEqual({ arquivo: "gabarito_passo", quantidade: 2 });
    const pedida = pedidaDaLista(pente!);
    expect(pedida).toEqual({ peca: "gabarito_passo" });
    expect(ehPedido({ tipo: "peca", id: 1, ...pedida, config: {} })).toBe(true);
    const recusado = gabaritosDaConfiguracao({ ...g, passo: 12 }, { apara_forro: 15 });
    expect(recusado.pecas.some((p) => p.arquivo === "gabarito_passo")).toBe(false);
    expect(recusado.recusados).toEqual([
      {
        arquivo: "gabarito_passo",
        motivo: "as lâminas ficam juntas demais para o dente do gabarito de passo",
      },
    ]);
  });
});
