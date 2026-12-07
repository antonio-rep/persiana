import { describe, expect, it } from "vitest";
import { listarStlDeReferencia } from "../../teste/referencia";
import { gabaritosDaConfiguracao } from "../geometria/gabaritos";
import { carregarManifold } from "../geometria/manifold";
import { gerarPeca } from "../geometria/pecas";
import { GABARITOS, pecaPedida } from "../geometria/protocolo";
import type { PecaPedida, Resposta, RespostaPeca } from "../geometria/protocolo";
import { pecasDaConfiguracao, pedidaDaLista } from "../geometria/segmentos";
import { calcular } from "../nucleo/calcular";
import type { Geometria } from "../nucleo/calcular";
import { CONFIG_PADRAO } from "../nucleo/config-padrao";
import { criarColetor, nomeNoPacote } from "./pacote";
import type { Coletor, FalhaDoPacote, MedidaDaPeca } from "./pacote";
import { ARQUIVO_DA_LISTA, arquivosComLista } from "./lista";
import { lerListaDeReferencia } from "../../teste/referencia";
import { gravarStlBinario } from "./stl";
import { gravarZip, nomeNoZipValido } from "./zip";
import type { ArquivoDoZip } from "./zip";

function geometriaPadrao(): Geometria {
  const r = calcular(CONFIG_PADRAO);
  if (!r.ok) throw new Error(r.erro.mensagem);
  return r.g;
}

/** Tetraedro de 10 mm, deslocado por `d` em X: uma malha fechada qualquer. */
function resposta(id: number, pedida: PecaPedida, d = 0, lado = 10): RespostaPeca {
  return {
    tipo: "peca",
    id,
    ...pedida,
    posicoes: new Float32Array([d, 0, 0, d + lado, 0, 0, d, lado, 0, d, 0, lado]),
    indices: new Uint32Array([0, 2, 1, 0, 1, 3, 1, 2, 3, 0, 3, 2]),
    volume: (lado * lado * lado) / 6,
    milissegundos: 1,
  };
}

interface Bancada {
  coletor: Coletor;
  pedidos: { pedida: PecaPedida; id: number }[];
  progresso: string[];
  prontos: ArquivoDoZip[][];
  medidas: MedidaDaPeca[][];
  falhas: FalhaDoPacote[];
}

function bancada(pedidas: readonly PecaPedida[], mesa = 300, primeiroId = 100): Bancada {
  const b: Bancada = { coletor: undefined as never, pedidos: [], progresso: [], prontos: [], medidas: [], falhas: [] };
  let id = primeiroId;
  b.coletor = criarColetor({
    pedidas,
    mesa,
    pedir: (pedida) => {
      id += 1;
      b.pedidos.push({ pedida, id });
      return id;
    },
    progresso: (feitas, total, pedida) => b.progresso.push(`${feitas}/${total} ${nomeNoPacote(pedida)}`),
    pronto: (arquivos, medidas) => {
      b.prontos.push(arquivos);
      b.medidas.push(medidas);
    },
    falhou: (falha) => b.falhas.push(falha),
  });
  return b;
}

const TRES: readonly PecaPedida[] = [
  pecaPedida("ponteira"),
  pecaPedida("travessa", 2),
  pecaPedida("calco_dilatacao"),
];

describe("nomeNoPacote", () => {
  it("peças do gerar.py em stl/, gabaritos em gabaritos/, travessa com o número", () => {
    expect(nomeNoPacote(pecaPedida("ponteira"))).toBe("stl/ponteira.stl");
    expect(nomeNoPacote(pecaPedida("travessa", 3))).toBe("stl/travessa_3.stl");
    expect(nomeNoPacote(pecaPedida("teste_suporte"))).toBe("stl/teste_suporte.stl");
    for (const gabarito of GABARITOS) {
      expect(nomeNoPacote(pecaPedida(gabarito))).toBe(`gabaritos/${gabarito}.stl`);
    }
  });
});

describe("criarColetor", () => {
  it("pede uma peça por vez, na ordem, e entrega os arquivos no fim", () => {
    const b = bancada(TRES);
    expect(b.coletor.ativo()).toBe(false);
    b.coletor.iniciar();
    expect(b.coletor.ativo()).toBe(true);
    expect(b.pedidos).toEqual([{ pedida: TRES[0], id: 101 }]);

    expect(b.coletor.receber(resposta(101, TRES[0]!))).toBe(true);
    expect(b.pedidos.length).toBe(2);
    expect(b.coletor.receber(resposta(102, TRES[1]!))).toBe(true);
    expect(b.prontos).toEqual([]);
    expect(b.coletor.receber(resposta(103, TRES[2]!))).toBe(true);

    expect(b.pedidos.map((p) => p.pedida)).toEqual(TRES);
    expect(b.progresso).toEqual([
      "0/3 stl/ponteira.stl",
      "1/3 stl/travessa_2.stl",
      "2/3 gabaritos/calco_dilatacao.stl",
    ]);
    expect(b.falhas).toEqual([]);
    expect(b.prontos.length).toBe(1);
    expect(b.prontos[0]!.map((a) => a.nome)).toEqual([
      "stl/ponteira.stl",
      "stl/travessa_2.stl",
      "gabaritos/calco_dilatacao.stl",
    ]);
    expect(b.coletor.ativo()).toBe(false);
  });

  it("cada arquivo é o STL que o botão Baixar gravaria da mesma malha", () => {
    const b = bancada(TRES);
    b.coletor.iniciar();
    TRES.forEach((pedida, i) => b.coletor.receber(resposta(101 + i, pedida, 7 * i, 10 + i)));
    b.prontos[0]!.forEach((arquivo, i) => {
      const r = resposta(0, TRES[i]!, 7 * i, 10 + i);
      expect(arquivo.bytes).toEqual(gravarStlBinario({ posicoes: r.posicoes, indices: r.indices }));
    });
  });

  it("junto vêm as medidas de cada peça, na ordem: tamanho, volume do worker e área da malha", () => {
    const b = bancada(TRES);
    b.coletor.iniciar();
    TRES.forEach((pedida, i) => b.coletor.receber(resposta(101 + i, pedida, 7 * i, 10 + i)));
    expect(b.medidas.length).toBe(1);
    expect(b.medidas[0]!.map((m) => m.pedida)).toEqual(TRES);
    b.medidas[0]!.forEach((medida, i) => {
      const lado = 10 + i;
      expect(medida.tamanho).toEqual([lado, lado, lado]);
      expect(medida.volume).toBeCloseTo((lado * lado * lado) / 6, 9);
      expect(medida.area).toBeCloseTo((lado * lado * (3 + Math.sqrt(3))) / 2, 3);
    });
  });

  it("resposta de outro id não é com ele: devolve false e segue esperando", () => {
    const b = bancada(TRES);
    b.coletor.iniciar();
    expect(b.coletor.receber(resposta(55, TRES[0]!))).toBe(false);
    expect(b.coletor.receber({ tipo: "erro", id: 55, mensagem: "x" })).toBe(false);
    expect(b.coletor.receber({ tipo: "erro", id: -1, mensagem: "x" })).toBe(false);
    expect(b.pedidos.length).toBe(1);
    expect(b.falhas).toEqual([]);
    expect(b.coletor.ativo()).toBe(true);
  });

  it("erro do worker numa peça encerra o pacote, sem arquivos", () => {
    const b = bancada(TRES);
    b.coletor.iniciar();
    b.coletor.receber(resposta(101, TRES[0]!));
    expect(b.coletor.receber({ tipo: "erro", id: 102, mensagem: "não deu" })).toBe(true);
    expect(b.falhas).toEqual([{ motivo: "erro", pedida: TRES[1], mensagem: "não deu" }]);
    expect(b.prontos).toEqual([]);
    expect(b.coletor.ativo()).toBe(false);
    // depois do fim nada mais é consumido nem pedido
    expect(b.coletor.receber(resposta(103, TRES[2]!))).toBe(false);
    expect(b.pedidos.length).toBe(2);
  });

  it("resposta com o id certo e a peça errada encerra o pacote", () => {
    const b = bancada(TRES);
    b.coletor.iniciar();
    expect(b.coletor.receber(resposta(101, pecaPedida("passador")))).toBe(true);
    expect(b.falhas).toEqual([{ motivo: "trocada", pedida: TRES[0] }]);

    const c = bancada([pecaPedida("travessa", 2)]);
    c.coletor.iniciar();
    c.coletor.receber(resposta(101, pecaPedida("travessa", 3)));
    expect(c.falhas).toEqual([{ motivo: "trocada", pedida: pecaPedida("travessa", 2) }]);
  });

  it("peça que não cabe na mesa encerra o pacote, com o tamanho", () => {
    const b = bancada(TRES, 100);
    b.coletor.iniciar();
    b.coletor.receber(resposta(101, TRES[0]!, 0, 90));
    expect(b.falhas).toEqual([]);
    b.coletor.receber(resposta(102, TRES[1]!, 0, 91));
    expect(b.falhas).toEqual([{ motivo: "mesa", pedida: TRES[1], tamanho: [91, 91, 91] }]);
    expect(b.prontos).toEqual([]);
  });

  it("malha que não vira STL encerra o pacote, com o motivo", () => {
    const b = bancada(TRES);
    b.coletor.iniciar();
    const ruim = resposta(101, TRES[0]!);
    ruim.indices = new Uint32Array([0, 1, 9]);
    b.coletor.receber(ruim);
    expect(b.falhas).toEqual([
      { motivo: "malha", pedida: TRES[0], mensagem: "malha inválida: STL não gravado" },
    ]);

    const c = bancada(TRES);
    c.coletor.iniciar();
    const vazia = resposta(101, TRES[0]!);
    vazia.posicoes = new Float32Array(0);
    c.coletor.receber(vazia);
    expect(c.falhas).toEqual([{ motivo: "malha", pedida: TRES[0], mensagem: "malha vazia" }]);
  });

  it("cancelar para sem avisar: nada mais é consumido, pedido ou entregue", () => {
    const b = bancada(TRES);
    b.coletor.iniciar();
    b.coletor.receber(resposta(101, TRES[0]!));
    b.coletor.cancelar();
    expect(b.coletor.ativo()).toBe(false);
    expect(b.coletor.receber(resposta(102, TRES[1]!))).toBe(false);
    expect(b.pedidos.length).toBe(2);
    expect(b.prontos).toEqual([]);
    expect(b.falhas).toEqual([]);
  });

  it("cancelar de dentro do progresso não deixa o pedido sair", () => {
    const pedidos: PecaPedida[] = [];
    const coletor: Coletor = criarColetor({
      pedidas: TRES,
      mesa: 300,
      pedir: (pedida) => pedidos.push(pedida),
      progresso: () => coletor.cancelar(),
      pronto: () => {
        throw new Error("não devia terminar");
      },
      falhou: () => {
        throw new Error("não devia falhar");
      },
    });
    coletor.iniciar();
    expect(pedidos).toEqual([]);
    expect(coletor.ativo()).toBe(false);
  });

  it("lista vazia ou com peça repetida falha ao iniciar, sem pedir nada", () => {
    const b = bancada([]);
    b.coletor.iniciar();
    expect(b.falhas).toEqual([{ motivo: "sem_pecas" }]);
    expect(b.pedidos).toEqual([]);

    const c = bancada([TRES[0]!, TRES[1]!, TRES[0]!]);
    c.coletor.iniciar();
    expect(c.falhas).toEqual([{ motivo: "repetida", pedida: TRES[0] }]);
    expect(c.pedidos).toEqual([]);
  });

  it("iniciar duas vezes lança", () => {
    const b = bancada(TRES);
    b.coletor.iniciar();
    expect(() => b.coletor.iniciar()).toThrow("coletor já iniciado");
  });
});

describe("pacote da configuração padrão, com as peças de verdade", () => {
  const g = geometriaPadrao();
  const pedidas = [
    ...pecasDaConfiguracao(g),
    ...gabaritosDaConfiguracao(g, CONFIG_PADRAO.gabaritos).pecas,
  ].map(pedidaDaLista);

  it("stl/ tem os arquivos de saida/janela_233x144/stl; gabaritos/ tem os sete; a lista começa igual à do gerar.py; o zip fecha", async () => {
    const m = await carregarManifold();
    const fila: Resposta[] = [];
    let id = 0;
    let arquivos: ArquivoDoZip[] | undefined;
    let medidas: MedidaDaPeca[] | undefined;
    const falhas: FalhaDoPacote[] = [];
    const coletor = criarColetor({
      pedidas,
      mesa: CONFIG_PADRAO.impressora.mesa,
      pedir: (pedida) => {
        id += 1;
        const p = gerarPeca(m, pedida.peca, g, pedida.segmento, CONFIG_PADRAO.gabaritos);
        fila.push({ tipo: "peca", id, ...pedida, ...p, milissegundos: 0 });
        return id;
      },
      progresso: () => undefined,
      pronto: (prontos, medidos) => {
        arquivos = prontos;
        medidas = medidos;
      },
      falhou: (falha) => falhas.push(falha),
    });
    coletor.iniciar();
    while (fila.length > 0) expect(coletor.receber(fila.shift()!)).toBe(true);

    expect(falhas).toEqual([]);
    expect(arquivos).toBeDefined();
    const nomes = arquivos!.map((a) => a.nome);
    expect(nomes.every(nomeNoZipValido)).toBe(true);
    expect(nomes.filter((n) => n.startsWith("stl/")).sort()).toEqual(
      listarStlDeReferencia("janela_233x144")
        .map((arquivo) => `stl/${arquivo}.stl`)
        .sort(),
    );
    expect(nomes.filter((n) => n.startsWith("gabaritos/")).sort()).toEqual(
      GABARITOS.map((gabarito) => `gabaritos/${gabarito}.stl`).sort(),
    );
    expect(nomes.length).toBe(pedidas.length);

    // Com a lista: o zip inteiro da janela, como a página o monta.
    const r = calcular(CONFIG_PADRAO);
    if (!r.ok) throw new Error(r.erro.mensagem);
    const itens = [
      ...pecasDaConfiguracao(g),
      ...gabaritosDaConfiguracao(g, CONFIG_PADRAO.gabaritos).pecas,
    ];
    const completos = arquivosComLista(g, r.avisos.map((a) => a.codigo), itens, arquivos!, medidas!);
    expect(completos.slice(0, -1)).toEqual(arquivos);
    const lista = completos.at(-1)!;
    expect(lista.nome).toBe(ARQUIVO_DA_LISTA);
    expect(nomeNoZipValido(lista.nome)).toBe(true);
    const texto = new TextDecoder("utf-8", { fatal: true }).decode(lista.bytes);
    expect(texto.startsWith(lerListaDeReferencia("janela_233x144"))).toBe(true);
    expect(texto).toContain("## Gabaritos (so da aplicacao web)");
    arquivos = completos;

    const zip = gravarZip(arquivos!, new Date(2026, 11, 7, 12, 0, 0));
    const soma = arquivos!.reduce((s, a) => s + 76 + 2 * a.nome.length + a.bytes.length, 22);
    expect(zip.length).toBe(soma);
    // Ordem de grandeza que dispensa compressão (D57).
    expect(zip.length).toBeLessThan(3 * 1024 * 1024);
  }, 60_000);
});
