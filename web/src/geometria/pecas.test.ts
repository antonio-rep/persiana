import { describe, expect, it } from "vitest";
import { contarVivos } from "../../teste/vivos";
import { malhaValida } from "./malha";
import { carregarManifold } from "./manifold";
import { gabaritosDaConfiguracao } from "./gabaritos";
import { emPosicaoDeImpressao, gerarPeca, solidoDaPeca } from "./pecas";
import { PECAS, ehResposta } from "./protocolo";
import type { PecaPedida } from "./protocolo";
import {
  arquivoDaPedida,
  pecasDaConfiguracao,
  pedidaDaLista,
  segmentosDaTravessa,
} from "./segmentos";
import { camposDaTravessa, travessa } from "./travessa";
import { caixaDaMalha } from "./stl-leitura";
import { calcular } from "../nucleo/calcular";
import type { Geometria } from "../nucleo/calcular";
import { CONFIG_PADRAO } from "../nucleo/config-padrao";

function geometriaPadrao(): Geometria {
  const r = calcular(CONFIG_PADRAO);
  if (!r.ok) throw new Error(r.erro.mensagem);
  return r.g;
}

describe("gerarPeca", () => {
  it("ponteira: malha válida, que passa na validação do protocolo", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    const p = gerarPeca(m, "ponteira", g);
    expect(malhaValida(p)).toBe(true);
    expect(p.volume).toBeCloseTo(4046.817, 2);
    expect(
      ehResposta({ tipo: "peca", id: 1, peca: "ponteira", ...p, milissegundos: 1 }),
    ).toBe(true);
  });

  it("malha continua legível depois de novas alocações no WASM (é cópia)", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    const p = gerarPeca(m, "ponteira", g);
    const copia = p.posicoes.slice();
    for (let i = 0; i < 50; i++) gerarPeca(m, "ponteira", g);
    expect(p.posicoes).toEqual(copia);
  });

  it("libera o sólido: gerar muitas vezes não acumula memória no WASM", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    const mb = (): number => process.memoryUsage().external / 1_048_576;
    for (let i = 0; i < 50; i++) gerarPeca(m, "ponteira", g);
    const antes = mb();
    for (let i = 0; i < 2_000; i++) gerarPeca(m, "ponteira", g);
    expect(mb() - antes).toBeLessThan(20);
    // Duas mil gerações levam segundos e a suíte roda arquivos em paralelo: o limite
    // padrão de 5 s mede a carga da máquina, não o vazamento.
  }, 60_000);
});

/** Toda peça da configuração padrão, gabaritos inclusive: cada travessa conta como uma. */
const GABARITOS_PADRAO = CONFIG_PADRAO.gabaritos;
const PEDIDAS: readonly (readonly [string, PecaPedida])[] = [
  ...pecasDaConfiguracao(geometriaPadrao()),
  ...gabaritosDaConfiguracao(geometriaPadrao(), GABARITOS_PADRAO).pecas,
].map((item) => {
  const pedida = pedidaDaLista(item);
  return [arquivoDaPedida(pedida), pedida] as const;
});

describe("gerarPeca: todas as peças da configuração padrão", () => {
  it("a lista cobre todas as peças do protocolo, com mais de uma travessa", () => {
    expect(new Set(PEDIDAS.map(([, pedida]) => pedida.peca))).toEqual(new Set(PECAS));
    expect(PEDIDAS.filter(([, pedida]) => pedida.peca === "travessa").length).toBeGreaterThan(1);
    expect(new Set(PEDIDAS.map(([arquivo]) => arquivo)).size).toBe(PEDIDAS.length);
  });

  it.each(PEDIDAS)("%s: malha válida, aceita pelo protocolo, na posição de impressão", async (_arquivo, pedida) => {
    const m = await carregarManifold();
    const p = gerarPeca(m, pedida.peca, geometriaPadrao(), pedida.segmento, GABARITOS_PADRAO);
    expect(malhaValida(p)).toBe(true);
    expect(p.volume).toBeGreaterThan(100);
    expect(ehResposta({ tipo: "peca", id: 1, ...pedida, ...p, milissegundos: 1 })).toBe(true);
    const c = caixaDaMalha(p.posicoes);
    expect(c.min[0]! + c.max[0]!).toBeCloseTo(0, 5);
    expect(c.min[1]! + c.max[1]!).toBeCloseTo(0, 5);
    expect(c.min[2]).toBeCloseTo(0, 6);
  });

  it("passador: volume da janela de referência", async () => {
    const m = await carregarManifold();
    expect(gerarPeca(m, "passador", geometriaPadrao()).volume).toBeCloseTo(3064.55, 1);
  });

  it.each(PEDIDAS)("%s: nenhum objeto do Manifold fica vivo depois de gerar (D49)", async (_arquivo, pedida) => {
    const m = await carregarManifold();
    const contagem = contarVivos(m);
    try {
      gerarPeca(m, pedida.peca, geometriaPadrao(), pedida.segmento, GABARITOS_PADRAO);
      expect(contagem.criados()).toBeGreaterThan(0);
      expect(contagem.vivos()).toBe(0);
    } finally {
      contagem.parar();
    }
  });
});

describe("travessa e emenda pelo pedido", () => {
  it("cada segmento pedido é o grupo de mesmo número", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    let conferidos = 0;
    for (const [, pedida] of PEDIDAS) {
      if (pedida.peca !== "travessa") continue;
      const grupo = segmentosDaTravessa(g).grupos.find((x) => x.segmento === pedida.segmento);
      if (grupo === undefined) throw new Error("grupo ausente");
      const direto = travessa(
        m,
        camposDaTravessa(g),
        g.Ltseg,
        grupo.pontaEsq,
        grupo.pontaDir,
        grupo.estacoes,
      );
      const pedido = solidoDaPeca(m, "travessa", g, pedida.segmento);
      try {
        // O deslocamento para a posição de impressão mexe no último dígito.
        expect(pedido.volume()).toBeCloseTo(direto.volume(), 6);
        expect(pedido.surfaceArea()).toBeCloseTo(direto.surfaceArea(), 6);
        // Mesma peça, não só mesmo volume: segmentos espelhados têm volume igual.
        const a = direto.boundingBox();
        const b = pedido.boundingBox();
        for (const i of [0, 1, 2] as const) {
          expect(b.max[i]! - b.min[i]!).toBeCloseTo(a.max[i]! - a.min[i]!, 5);
        }
        expect(pedido.genus()).toBe(direto.genus());
        conferidos += 1;
      } finally {
        direto.delete();
        pedido.delete();
      }
    }
    expect(conferidos).toBeGreaterThan(1);
  });

  it("recusa segmento que a configuração não tem", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    const n = PEDIDAS.filter(([, pedida]) => pedida.peca === "travessa").length;
    expect(() => gerarPeca(m, "travessa", g, n + 1)).toThrow(/não tem o segmento de travessa/);
    expect(() => gerarPeca(m, "travessa", g, 200)).toThrow(/não tem o segmento de travessa/);
  });

  it("recusa travessa sem segmento, segmento fora da faixa e segmento em outra peça", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    expect(() => gerarPeca(m, "travessa", g)).toThrow(/falta o número do segmento/);
    for (const ruim of [0, -1, 1.5, 201, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => gerarPeca(m, "travessa", g, ruim), String(ruim)).toThrow(
        /falta o número do segmento/,
      );
    }
    expect(() => gerarPeca(m, "ponteira", g, 1)).toThrow(/não tem segmento/);
    expect(() => gerarPeca(m, "emenda_travessa", g, 1)).toThrow(/não tem segmento/);
  });

  it("gabarito de corte: precisa da seção gabaritos e usa a apara dela", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    expect(() => gerarPeca(m, "gabarito_corte", g)).toThrow(/falta a seção gabaritos/);
    expect(() => gerarPeca(m, "gabarito_corte", g, 1, GABARITOS_PADRAO)).toThrow(/não tem segmento/);
    const a = gerarPeca(m, "gabarito_corte", g, undefined, { apara_forro: 15 });
    const b = gerarPeca(m, "gabarito_corte", g, undefined, { apara_forro: 40 });
    // Mesma placa e mesmas fendas, em outro lugar: volume igual, malha diferente.
    expect(b.volume).toBeCloseTo(a.volume, 6);
    expect(Array.from(b.posicoes)).not.toEqual(Array.from(a.posicoes));
    // Largura da tira no limite da impressora: recusado com o motivo.
    expect(() =>
      gerarPeca(m, "gabarito_corte", { ...g, c: 270 }, undefined, GABARITOS_PADRAO),
    ).toThrow(/não cabe/);
  });

  it("gabarito de passo: sai só da geometria, sem segmento, e segue o passo", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    expect(() => gerarPeca(m, "gabarito_passo", g, 1)).toThrow(/não tem segmento/);
    // Não usa a seção gabaritos: com ela ou sem ela, a mesma peça.
    const sem = gerarPeca(m, "gabarito_passo", g);
    const com = gerarPeca(m, "gabarito_passo", g, undefined, GABARITOS_PADRAO);
    expect(Array.from(com.posicoes)).toEqual(Array.from(sem.posicoes));
    const outro = gerarPeca(m, "gabarito_passo", { ...g, passo: g.passo + 3 });
    expect(Array.from(outro.posicoes)).not.toEqual(Array.from(sem.posicoes));
    expect(() => gerarPeca(m, "gabarito_passo", { ...g, passo: g.lmax })).toThrow(/dois assentos/);
  });

  it("batente e berço: saem só da geometria, sem segmento, e seguem a largura da tira", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    for (const peca of ["gabarito_batente", "gabarito_berco"] as const) {
      expect(() => gerarPeca(m, peca, g, 1)).toThrow(/não tem segmento/);
      const a = gerarPeca(m, peca, g);
      const b = gerarPeca(m, peca, { ...g, c: g.c - 10, wy: g.wy - 5 });
      expect(b.volume).toBeLessThan(a.volume);
      expect(() => gerarPeca(m, peca, { ...g, lmax: 100 })).toThrow(/não cabe/);
    }
  });

  it("guias de furação: saem só da geometria, sem segmento, e seguem o perfil U", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    for (const peca of ["guia_furo_fundo", "guia_furo_aba"] as const) {
      expect(() => gerarPeca(m, peca, g, 1)).toThrow(/não tem segmento/);
      const a = gerarPeca(m, peca, g);
      const b = gerarPeca(m, peca, { ...g, u_larg: g.u_larg + 4 });
      expect(b.volume).toBeGreaterThan(a.volume);
      expect(() => gerarPeca(m, peca, { ...g, lmax: 30 })).toThrow(/não cabe/);
    }
  });

  it("calço de dilatação: sai só da geometria, sem segmento, e segue a folga", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    expect(() => gerarPeca(m, "calco_dilatacao", g, 1)).toThrow(/não tem segmento/);
    const a = gerarPeca(m, "calco_dilatacao", g);
    const b = gerarPeca(m, "calco_dilatacao", { ...g, folga_p: 2 * g.folga_p });
    expect(b.volume).toBeCloseTo(2 * a.volume, 3);
    expect(() => gerarPeca(m, "calco_dilatacao", { ...g, lmax: 40 })).toThrow(/não cabe/);
  });

  it("recusa a emenda em travessa de um segmento só", async () => {
    const m = await carregarManifold();
    const umSo: Geometria = { ...geometriaPadrao(), nt: 1 };
    expect(() => gerarPeca(m, "emenda_travessa", umSo)).toThrow(/não há emenda/);
  });

  it("as recusas não deixam objeto do Manifold vivo", async () => {
    const m = await carregarManifold();
    const g = geometriaPadrao();
    const contagem = contarVivos(m);
    try {
      expect(() => gerarPeca(m, "travessa", g, 199)).toThrow();
      expect(() => gerarPeca(m, "travessa", g)).toThrow();
      expect(() => gerarPeca(m, "ponteira", g, 1)).toThrow();
      expect(() => gerarPeca(m, "emenda_travessa", { ...g, nt: 1 })).toThrow();
      // Travessa sem lugar para a orelha: recusada antes de criar qualquer sólido.
      // (Falha no meio de uma construção está em vivos.test.ts.)
      expect(() => gerarPeca(m, "travessa", { ...g, tr_bloco: 1e6 }, 1)).toThrow();
      // E sólido que nasce e é recusado depois: peça vazia na posição de impressão.
      const cubo = m.Manifold.cube([1, 1, 1]);
      const vazio = cubo.subtract(cubo);
      cubo.delete();
      expect(() => emPosicaoDeImpressao(vazio)).toThrow(/peça vazia/);
      expect(contagem.vivos()).toBe(0);
    } finally {
      contagem.parar();
    }
  });
});

describe("emPosicaoDeImpressao", () => {
  it("centra em XY e apoia em Z = 0 um sólido fora do lugar", async () => {
    const m = await carregarManifold();
    const fora = m.Manifold.cube([10, 4, 6]).translate([100, -50, 7]);
    const s = emPosicaoDeImpressao(fora);
    try {
      const { min, max } = s.boundingBox();
      expect(min).toEqual([-5, -2, 0]);
      expect(max).toEqual([5, 2, 6]);
      expect(s.volume()).toBeCloseTo(240, 9);
    } finally {
      s.delete();
    }
  });

  it("devolve o próprio sólido quando já está no lugar", async () => {
    const m = await carregarManifold();
    const s = m.Manifold.cube([10, 4, 6], false).translate([-5, -2, 0]);
    const mesmo = emPosicaoDeImpressao(s);
    try {
      expect(mesmo).toBe(s);
    } finally {
      mesmo.delete();
    }
  });

  it("recusa sólido vazio", async () => {
    const m = await carregarManifold();
    const cubo = m.Manifold.cube([1, 1, 1]);
    const vazio = cubo.subtract(cubo);
    cubo.delete();
    expect(() => emPosicaoDeImpressao(vazio)).toThrow(/peça vazia/);
  });

  it("deslocar muitas vezes não acumula memória no WASM (o sólido recebido é liberado)", async () => {
    const m = await carregarManifold();
    const mb = (): number => process.memoryUsage().external / 1_048_576;
    const uma = (): void => {
      const base = m.Manifold.sphere(10, 64);
      const fora = base.translate([30, 20, 10]);
      base.delete();
      emPosicaoDeImpressao(fora).delete();
    };
    for (let i = 0; i < 30; i++) uma();
    const antes = mb();
    for (let i = 0; i < 600; i++) uma();
    expect(mb() - antes).toBeLessThan(20);
  }, 60_000);
});
