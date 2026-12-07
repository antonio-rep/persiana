import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { describe, expect, it } from "vitest";
import { geometriaDaVariacao } from "../../teste/comparacao";
import { lerReferenciaDePecas } from "../../teste/referencia";
import { contarVivos } from "../../teste/vivos";
import { LIMITES, LIMITES_DA_APLICACAO } from "../nucleo/config";
import { gabaritoDeCorte } from "./gabarito-corte";
import {
  ALIVIO_DO_BATENTE,
  BATENTE_DO_GABARITO,
  COMPRIMENTO_DA_FENDA,
  COMPRIMENTO_DO_GABARITO,
  LARGURA_DA_FENDA,
  MARGEM_DO_GABARITO,
  PLACA_DO_GABARITO,
  camposDoGabaritoDeCorte,
  gabaritosDaConfiguracao,
  medidasDoGabaritoDeCorte,
} from "./gabaritos";
import type { CamposDoGabaritoDeCorte } from "./gabaritos";
import { malhaFechada, malhaParaImprimir } from "./malha";
import { carregarManifold } from "./manifold";
import { GABARITOS, PECAS_DO_GERAR_PY, ehPedido } from "./protocolo";
import { arquivoDaPedida, pecasDaConfiguracao, pedidaDaLista } from "./segmentos";

/** Gabarito de corte do forro (F4.8, D50). Peça sem referência no gerar.py. */

const PADRAO: CamposDoGabaritoDeCorte = { c: 100, t: 8, lmax: 280, apara: 15 };

/** Volume do sólido dentro de uma caixa, mm³. */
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

const CASOS: readonly (readonly [string, CamposDoGabaritoDeCorte])[] = [
  ["janela padrão", PADRAO],
  ["tira estreita, forro fino, apara mínima", { c: 40, t: 4, lmax: 280, apara: 3 }],
  ["tira larga, forro grosso, apara máxima", { c: 250, t: 15, lmax: 300, apara: 60 }],
  ["apara maior que a tira", { c: 40, t: 8, lmax: 280, apara: 60 }],
  ["impressora pequena: gabarito mais curto", { c: 60, t: 8, lmax: 100, apara: 15 }],
  ["medidas quebradas", { c: 97.3, t: 7.6, lmax: 233.5, apara: 12.7 }],
];

describe("medidasDoGabaritoDeCorte", () => {
  it("janela padrão: as medidas da decisão D50", () => {
    const r = medidasDoGabaritoDeCorte(PADRAO);
    expect(r).toEqual({
      ok: true,
      medidas: {
        comprimento: 150,
        largura: 120,
        altura: 13.5,
        alturaDoBatente: 7.5,
        fendas: { apara: 15, largura: 100 },
        fimDaPlaca: 115,
      },
    });
  });

  it("a fenda da largura fica a lamina.largura do batente, qualquer que seja a apara", () => {
    for (const apara of [3, 15, 40, 60]) {
      for (const c of [70, 100, 180]) {
        const r = medidasDoGabaritoDeCorte({ ...PADRAO, c, apara });
        expect(r.ok, `${c}/${apara}`).toBe(true);
        if (r.ok) expect(r.medidas.fendas).toEqual({ apara, largura: c });
      }
    }
  });

  it("gabarito mais curto quando a peça máxima da impressora é menor que 150 mm", () => {
    const r = medidasDoGabaritoDeCorte({ ...PADRAO, c: 60, lmax: 100 });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.medidas.comprimento).toBe(100);
  });

  it.each([
    ["não cabe na impressora", { ...PADRAO, c: 250, lmax: 200 }, /não cabe/],
    ["no limite cabe", { ...PADRAO, c: 180, lmax: 200 }, undefined],
    ["um décimo acima não cabe", { ...PADRAO, c: 180.1, lmax: 200 }, /não cabe/],
    ["fendas se encontram", { ...PADRAO, c: 40, apara: 42 }, /fendas/],
    ["fendas a 5 mm: aceito", { ...PADRAO, c: 40, apara: 45 }, undefined],
    ["apara igual à largura", { ...PADRAO, c: 50, apara: 50 }, /fendas/],
    ["forro fino demais", { ...PADRAO, t: 2.4 }, /forro fino/],
    ["apara colada no batente", { ...PADRAO, apara: 2.3 }, /apara pequena/],
  ] as const)("%s", (_nome, campos, motivo) => {
    const r = medidasDoGabaritoDeCorte(campos);
    if (motivo === undefined) {
      expect(r.ok).toBe(true);
    } else {
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.motivo).toMatch(motivo);
    }
  });

  it("recusa o que não é número finito e positivo", () => {
    for (const nome of ["c", "t", "lmax", "apara"] as const) {
      for (const ruim of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, "10", null, undefined]) {
        const campos = { ...PADRAO, [nome]: ruim } as unknown as CamposDoGabaritoDeCorte;
        expect(() => medidasDoGabaritoDeCorte(campos), `${nome}=${String(ruim)}`).toThrow(
          new RegExp(`${nome} deve ser`),
        );
      }
    }
  });

  it("nunca lança dentro dos limites da configuração: responde medidas ou motivo", () => {
    const de = (limite: { min: number; max: number }): number[] => [
      limite.min,
      (limite.min + limite.max) / 2,
      limite.max,
    ];
    let aceitos = 0;
    let recusados = 0;
    for (const c of de(LIMITES.lamina.largura)) {
      for (const t of de(LIMITES.lamina.espessura)) {
        for (const lmax of de(LIMITES.impressora.comprimento_max_peca)) {
          for (const apara of de(LIMITES_DA_APLICACAO.gabaritos.apara_forro)) {
            const r = medidasDoGabaritoDeCorte({ c, t, lmax, apara });
            if (r.ok) {
              aceitos += 1;
              expect(r.medidas.largura).toBeLessThanOrEqual(lmax);
              expect(r.medidas.comprimento).toBeLessThanOrEqual(lmax);
              expect(r.medidas.alturaDoBatente).toBeLessThan(t);
            } else {
              recusados += 1;
              expect(r.motivo.length).toBeGreaterThan(10);
            }
          }
        }
      }
    }
    expect(aceitos).toBeGreaterThan(20);
    expect(recusados).toBeGreaterThan(0);
  });

  it("camposDoGabaritoDeCorte pega a largura, a espessura e a peça máxima de g, e a apara da configuração", () => {
    const g = geometriaDaVariacao(lerReferenciaDePecas().variacoes[0]!);
    expect(camposDoGabaritoDeCorte(g, { apara_forro: 22 })).toEqual({
      c: g.c,
      t: g.t,
      lmax: g.lmax,
      apara: 22,
    });
  });
});

describe.each(CASOS)("gabaritoDeCorte: %s", (_nome, campos) => {
  const r = medidasDoGabaritoDeCorte(campos);
  if (!r.ok) throw new Error(`caso recusado: ${r.motivo}`);
  const md = r.medidas;
  const x0 = (md.comprimento - COMPRIMENTO_DA_FENDA) / 2;
  const x1 = x0 + COMPRIMENTO_DA_FENDA;
  const meia = LARGURA_DA_FENDA / 2;

  it("malha fechada, peça única, com os dois furos das fendas, sem objeto vivo", async () => {
    const m = await carregarManifold();
    const contagem = contarVivos(m);
    try {
      const s = gabaritoDeCorte(m, campos);
      try {
        expect(s.status()).toBe("NoError");
        expect(malhaFechada(malhaParaImprimir(s))).toBe(true);
        const partes = s.decompose();
        expect(partes).toHaveLength(1);
        for (const parte of partes) parte.delete();
        // Duas fendas que atravessam a placa.
        expect(s.genus()).toBe(2);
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
    const s = gabaritoDeCorte(m, campos);
    try {
      const { min, max } = s.boundingBox();
      expect(min[0]).toBeCloseTo(0, 6);
      expect(max[0]).toBeCloseTo(md.comprimento, 6);
      expect(min[1]).toBeCloseTo(-BATENTE_DO_GABARITO, 6);
      expect(max[1]).toBeCloseTo(Math.max(campos.c, campos.apara) + MARGEM_DO_GABARITO, 6);
      expect(min[2]).toBeCloseTo(0, 6);
      expect(max[2]).toBeCloseTo(PLACA_DO_GABARITO + campos.t - ALIVIO_DO_BATENTE, 6);
      expect(max[1] - min[1]).toBeCloseTo(md.largura, 6);
      expect(max[2]).toBeCloseTo(md.altura, 6);
      const placa = md.comprimento * md.largura * PLACA_DO_GABARITO;
      const batente = md.comprimento * BATENTE_DO_GABARITO * (campos.t - ALIVIO_DO_BATENTE);
      const fendas = 2 * COMPRIMENTO_DA_FENDA * LARGURA_DA_FENDA * PLACA_DO_GABARITO;
      expect(s.volume()).toBeCloseTo(placa + batente - fendas, 4);
    } finally {
      s.delete();
    }
  });

  it("o batente encosta no forro em Y = 0 e desce menos que a espessura do forro", async () => {
    const m = await carregarManifold();
    const s = gabaritoDeCorte(m, campos);
    try {
      const z0 = PLACA_DO_GABARITO;
      const z1 = z0 + campos.t;
      const x = [0, md.comprimento] as const;
      // Do lado do batente, material até a face; do lado do forro, nada acima da placa.
      const fatia = 0.25 * md.comprimento * (campos.t - ALIVIO_DO_BATENTE);
      expect(volumeEm(m, s, x, [-0.25, 0], [z0, z1])).toBeCloseTo(fatia, 5);
      expect(volumeEm(m, s, x, [0, md.fimDaPlaca + 1], [z0 + 1e-6, z1])).toBeCloseTo(0, 6);
      // Folga para a bancada.
      expect(volumeEm(m, s, x, [-10, 0], [z1 - ALIVIO_DO_BATENTE + 1e-6, z1 + 1])).toBeCloseTo(0, 6);
    } finally {
      s.delete();
    }
  });

  it.each([
    ["apara", campos.apara],
    ["largura da tira", campos.c],
  ] as const)("fenda da %s: vazia no lugar certo, cheia em volta, fechada nas pontas", async (_qual, y) => {
    const m = await carregarManifold();
    const s = gabaritoDeCorte(m, campos);
    try {
      const z = [0, PLACA_DO_GABARITO] as const;
      // Aberta de lado a lado da placa, centrada em y.
      expect(volumeEm(m, s, [x0, x1], [y - meia, y + meia], z)).toBeCloseTo(0, 6);
      // Parede cheia logo dos dois lados: a largura da fenda é a declarada.
      const lasca = 0.3 * COMPRIMENTO_DA_FENDA * PLACA_DO_GABARITO;
      expect(volumeEm(m, s, [x0, x1], [y - meia - 0.3, y - meia], z)).toBeCloseTo(lasca, 5);
      expect(volumeEm(m, s, [x0, x1], [y + meia, y + meia + 0.3], z)).toBeCloseTo(lasca, 5);
      // Fechada antes e depois: a placa não se parte.
      const ponta = x0 * LARGURA_DA_FENDA * PLACA_DO_GABARITO;
      expect(x0).toBeGreaterThanOrEqual(MARGEM_DO_GABARITO);
      expect(volumeEm(m, s, [0, x0], [y - meia, y + meia], z)).toBeCloseTo(ponta, 5);
      expect(volumeEm(m, s, [x1, md.comprimento], [y - meia, y + meia], z)).toBeCloseTo(ponta, 5);
    } finally {
      s.delete();
    }
  });
});

describe("gabaritoDeCorte: recusas e variações", () => {
  it("lança com o motivo quando a configuração não permite, sem deixar objeto vivo", async () => {
    const m = await carregarManifold();
    const contagem = contarVivos(m);
    try {
      expect(() => gabaritoDeCorte(m, { ...PADRAO, c: 250, lmax: 200 })).toThrow(
        /gabarito de corte: .*não cabe/,
      );
      expect(() => gabaritoDeCorte(m, { ...PADRAO, c: 40, apara: 42 })).toThrow(/fendas/);
      expect(() => gabaritoDeCorte(m, { ...PADRAO, c: Number.NaN })).toThrow(/c deve ser/);
      expect(contagem.vivos()).toBe(0);
    } finally {
      contagem.parar();
    }
  });

  it("sai em toda variação da referência de peças, com a apara padrão", async () => {
    const m = await carregarManifold();
    const variacoes = lerReferenciaDePecas().variacoes;
    expect(variacoes.length).toBeGreaterThanOrEqual(19);
    for (const variacao of variacoes) {
      const g = geometriaDaVariacao(variacao);
      const campos = camposDoGabaritoDeCorte(g, { apara_forro: 15 });
      const s = gabaritoDeCorte(m, campos);
      try {
        expect(malhaFechada(malhaParaImprimir(s)), variacao.nome).toBe(true);
        const { min, max } = s.boundingBox();
        expect(max[0] - min[0], variacao.nome).toBeLessThanOrEqual(g.lmax + 1e-9);
        expect(max[1] - min[1], variacao.nome).toBeLessThanOrEqual(g.lmax + 1e-9);
        expect(max[0] - min[0]).toBe(Math.min(COMPRIMENTO_DO_GABARITO, g.lmax));
      } finally {
        s.delete();
      }
    }
  });
});

describe("gabaritosDaConfiguracao", () => {
  const g = geometriaDaVariacao(lerReferenciaDePecas().variacoes[0]!);

  it("um gabarito de corte quando dá para fazer; peça que o protocolo aceita", () => {
    const r = gabaritosDaConfiguracao(g, { apara_forro: 15 });
    // Os outros gabaritos têm teste próprio; aqui, só o de corte, que vem primeiro.
    expect(r.recusados).toEqual([]);
    expect(r.pecas[0]).toEqual({ arquivo: "gabarito_corte", quantidade: 1 });
    expect(r.pecas.filter((p) => p.arquivo === "gabarito_corte")).toHaveLength(1);
    const pedida = pedidaDaLista(r.pecas[0]!);
    expect(pedida).toEqual({ peca: "gabarito_corte" });
    expect(arquivoDaPedida(pedida)).toBe("gabarito_corte");
    expect(ehPedido({ tipo: "peca", id: 1, ...pedida, config: {} })).toBe(true);
  });

  it("recusado com motivo quando não dá, sem peça na lista", () => {
    const r = gabaritosDaConfiguracao({ ...g, c: 40 }, { apara_forro: 42 });
    // Os outros gabaritos não dependem do que recusou este: continuam na lista.
    expect(r.pecas.map((p) => p.arquivo)).toEqual(GABARITOS.filter((x) => x !== "gabarito_corte"));
    expect(r.recusados).toHaveLength(1);
    expect(r.recusados[0]!.arquivo).toBe("gabarito_corte");
    expect(r.recusados[0]!.motivo).toMatch(/fendas/);
  });

  it("gabaritos ficam fora da lista de peças do gerar.py, e os nomes não se repetem", () => {
    const daReferencia = pecasDaConfiguracao(g).map((item) => item.arquivo);
    for (const gabarito of GABARITOS) {
      expect(daReferencia).not.toContain(gabarito);
      expect(PECAS_DO_GERAR_PY as readonly string[]).not.toContain(gabarito);
    }
    const todos = [...GABARITOS];
    expect(new Set(todos).size).toBe(todos.length);
    // Todo gabarito do protocolo é oferecido, ou recusado, por esta função.
    const r = gabaritosDaConfiguracao(g, { apara_forro: 15 });
    expect([...r.pecas.map((p) => p.arquivo), ...r.recusados.map((x) => x.arquivo)].sort()).toEqual(
      [...GABARITOS].sort(),
    );
  });
});
