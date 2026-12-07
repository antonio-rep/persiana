/**
 * Pacote de uma janela: todos os STL, pedidos ao worker um por vez. Ver D57.
 *
 * O coletor não fala com o worker nem com a página: quem chama entrega as
 * respostas e recebe o progresso, os arquivos prontos ou o motivo da falha.
 */
import { areaDaMalhaIndexada } from "../geometria/malha";
import { GABARITOS } from "../geometria/protocolo";
import type { PecaPedida, Resposta } from "../geometria/protocolo";
import { arquivoDaPedida } from "../geometria/segmentos";
import { verificarMesa } from "./mesa";
import type { TamanhoNaMesa } from "./mesa";
import { gravarStlBinario } from "./stl";
import type { ArquivoDoZip } from "./zip";

/** Pasta das peças que o gerar.py também grava, com o nome que ele usa. */
export const PASTA_DOS_STL = "stl";
/** Pasta das peças só da aplicação, para `stl/` ficar comparável com a do Python. */
export const PASTA_DOS_GABARITOS = "gabaritos";

/** Caminho do STL de uma peça dentro do pacote. */
export function nomeNoPacote(pedida: PecaPedida): string {
  const gabarito = (GABARITOS as readonly string[]).includes(pedida.peca);
  return `${gabarito ? PASTA_DOS_GABARITOS : PASTA_DOS_STL}/${arquivoDaPedida(pedida)}.stl`;
}

/** O que a lista de peças precisa saber de cada STL do pacote. */
export interface MedidaDaPeca {
  pedida: PecaPedida;
  tamanho: TamanhoNaMesa;
  /** mm³, como o worker mediu no sólido */
  volume: number;
  /** mm², da malha recebida */
  area: number;
}

export type FalhaDoPacote =
  | { motivo: "sem_pecas" }
  | { motivo: "repetida"; pedida: PecaPedida }
  /** O worker respondeu erro para a peça. */
  | { motivo: "erro"; pedida: PecaPedida; mensagem: string }
  /** A resposta veio com o id esperado, mas de outra peça. */
  | { motivo: "trocada"; pedida: PecaPedida }
  | { motivo: "mesa"; pedida: PecaPedida; tamanho: TamanhoNaMesa }
  /** A malha não virou STL ou não pôde ser medida. */
  | { motivo: "malha"; pedida: PecaPedida; mensagem: string };

export interface OpcoesDoColetor {
  /** As peças do pacote, na ordem dos arquivos. */
  pedidas: readonly PecaPedida[];
  /** `impressora.mesa` da configuração das peças, mm. */
  mesa: number;
  /** Envia o pedido de uma peça e devolve o id com que ele foi. */
  pedir: (pedida: PecaPedida) => number;
  /** Chamada antes de cada pedido: `feitas` de `total`, e a peça que vai ser pedida. */
  progresso: (feitas: number, total: number, pedida: PecaPedida) => void;
  /** Os STL e, na mesma ordem, as medidas de cada peça. */
  pronto: (arquivos: ArquivoDoZip[], medidas: MedidaDaPeca[]) => void;
  falhou: (falha: FalhaDoPacote) => void;
}

export interface Coletor {
  /** Pede a primeira peça. Só uma vez. */
  iniciar(): void;
  /**
   * Entrega uma resposta do worker. Devolve `true` se era a que o coletor
   * esperava (e então ela foi consumida), `false` se não é com ele.
   */
  receber(resposta: Resposta): boolean;
  /** Para sem avisar: respostas que chegarem depois não são consumidas. */
  cancelar(): void;
  ativo(): boolean;
}

function textoDoErro(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro);
}

/**
 * Junta os STL de `pedidas`. Qualquer peça que falhe, venha trocada ou não
 * caiba na mesa encerra o pacote com `falhou`: não sai pacote incompleto.
 */
export function criarColetor(opcoes: OpcoesDoColetor): Coletor {
  const { pedidas, mesa } = opcoes;
  const arquivos: ArquivoDoZip[] = [];
  const medidas: MedidaDaPeca[] = [];
  let estado: "novo" | "ativo" | "fim" = "novo";
  let indice = 0;
  let idEsperado: number | undefined;

  function encerrar(): void {
    estado = "fim";
    idEsperado = undefined;
  }

  function falhar(falha: FalhaDoPacote): void {
    encerrar();
    opcoes.falhou(falha);
  }

  function pedirAtual(): void {
    const pedida = pedidas[indice]!;
    opcoes.progresso(indice, pedidas.length, pedida);
    // `progresso` pode ter cancelado.
    if (estado !== "ativo") return;
    idEsperado = opcoes.pedir(pedida);
  }

  return {
    iniciar(): void {
      if (estado !== "novo") throw new Error("coletor já iniciado");
      estado = "ativo";
      if (pedidas.length === 0) {
        falhar({ motivo: "sem_pecas" });
        return;
      }
      const nomes = new Set<string>();
      for (const pedida of pedidas) {
        const nome = nomeNoPacote(pedida);
        if (nomes.has(nome)) {
          falhar({ motivo: "repetida", pedida });
          return;
        }
        nomes.add(nome);
      }
      pedirAtual();
    },

    receber(resposta: Resposta): boolean {
      if (estado !== "ativo" || idEsperado === undefined || resposta.id !== idEsperado) {
        return false;
      }
      const pedida = pedidas[indice]!;
      if (resposta.tipo === "erro") {
        falhar({ motivo: "erro", pedida, mensagem: resposta.mensagem });
        return true;
      }
      if (resposta.peca !== pedida.peca || resposta.segmento !== pedida.segmento) {
        falhar({ motivo: "trocada", pedida });
        return true;
      }
      let bytes: Uint8Array;
      let medida: MedidaDaPeca;
      try {
        const malha = { posicoes: resposta.posicoes, indices: resposta.indices };
        const naMesa = verificarMesa(resposta.posicoes, mesa);
        if (!naMesa.cabe) {
          falhar({ motivo: "mesa", pedida, tamanho: naMesa.tamanho });
          return true;
        }
        bytes = gravarStlBinario(malha);
        medida = {
          pedida,
          tamanho: naMesa.tamanho,
          volume: resposta.volume,
          area: areaDaMalhaIndexada(malha),
        };
      } catch (erro) {
        falhar({ motivo: "malha", pedida, mensagem: textoDoErro(erro) });
        return true;
      }
      arquivos.push({ nome: nomeNoPacote(pedida), bytes });
      medidas.push(medida);
      indice += 1;
      if (indice < pedidas.length) {
        pedirAtual();
      } else {
        encerrar();
        opcoes.pronto(arquivos, medidas);
      }
      return true;
    },

    cancelar(): void {
      encerrar();
    },

    ativo(): boolean {
      return estado === "ativo";
    },
  };
}
