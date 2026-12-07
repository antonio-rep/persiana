/**
 * Escolha da peça mostrada no modo Peça e baixada em STL (D45, D48). Só DOM;
 * texto só por `textContent` e atributos. A escolha vale para a sessão: não
 * entra no projeto.
 *
 * As opções acompanham a configuração: a travessa aparece uma vez por grupo
 * de segmentos (`Travessa 1`, `Travessa 2`...) e a emenda só quando há mais de
 * um segmento.
 */
import { GABARITOS, PECAS, ehSegmento } from "../geometria/protocolo";
import type { NomePeca, PecaPedida } from "../geometria/protocolo";

/** Nome de cada peça para a tela. O tipo obriga a ter um para cada peça do protocolo. */
export const ROTULO_DA_PECA: Readonly<Record<NomePeca, string>> = {
  ponteira: "Ponteira",
  passador: "Passador",
  suporte_guia: "Suporte da guia",
  travessa: "Travessa",
  emenda_travessa: "Emenda da travessa",
  tambor: "Tambor",
  roldana: "Roldana",
  sapata: "Sapata",
  cunho: "Cunho",
  teste_suporte: "Teste do suporte",
  gabarito_corte: "Gabarito de corte do forro",
  gabarito_passo: "Gabarito de passo dos cordões",
  gabarito_batente: "Batente de ponta da tira",
  gabarito_berco: "Berço do passador",
  guia_furo_fundo: "Guia de furação do fundo do perfil U",
  guia_furo_aba: "Guia de furação das abas do perfil U",
  calco_dilatacao: "Calço da folga de dilatação",
};

/** Peça com que a página abre. Toda configuração a tem. */
export const PECA_INICIAL: PecaPedida = { peca: "ponteira" };

/** Opções antes de haver configuração calculada: as peças que toda configuração tem. */
export const PECAS_SEM_CONFIGURACAO: readonly PecaPedida[] = PECAS.flatMap(
  (peca): PecaPedida[] =>
    peca === "travessa" ||
    peca === "emenda_travessa" ||
    (GABARITOS as readonly string[]).includes(peca)
      ? []
      : [{ peca }],
);

/** Nome da peça para a tela: `Travessa 3`, `Ponteira`. */
export function rotuloDaPedida(pedida: PecaPedida): string {
  return pedida.peca === "travessa"
    ? `${ROTULO_DA_PECA.travessa} ${pedida.segmento}`
    : ROTULO_DA_PECA[pedida.peca];
}

/** Valor da opção no `<select>`: `travessa:3`, `ponteira`. */
export function valorDaPedida(pedida: PecaPedida): string {
  return pedida.peca === "travessa" ? `travessa:${pedida.segmento}` : pedida.peca;
}

const VALOR_DE_TRAVESSA = /^travessa:([1-9][0-9]{0,2})$/;

/**
 * Lê o valor de um `<select>` como entrada de fora: só vale nome do protocolo
 * ou `travessa:N` com N inteiro dentro do teto, escrito sem zeros nem sinais.
 */
export function pedidaComValor(valor: unknown): PecaPedida | undefined {
  if (typeof valor !== "string") return undefined;
  const travessa = VALOR_DE_TRAVESSA.exec(valor);
  if (travessa !== null) {
    const segmento = Number(travessa[1]);
    return ehSegmento(segmento) ? { peca: "travessa", segmento } : undefined;
  }
  const peca = PECAS.find((nome) => nome === valor);
  // "travessa" sem número não é peça que se possa pedir.
  return peca === undefined || peca === "travessa" ? undefined : { peca };
}

export function textoDeGerando(pedida: PecaPedida): string {
  return `Gerando ${rotuloDaPedida(pedida).toLowerCase()}…`;
}

/**
 * Escolha que vale depois de trocar as opções: a mesma, se a configuração
 * ainda tem a peça; senão a inicial. Lança se nem a inicial está nas opções.
 */
export function escolhaEntre(atual: PecaPedida, opcoes: readonly PecaPedida[]): PecaPedida {
  const valores = new Set(opcoes.map(valorDaPedida));
  if (valores.has(valorDaPedida(atual))) return atual;
  if (valores.has(valorDaPedida(PECA_INICIAL))) return PECA_INICIAL;
  throw new Error("lista de peças sem a peça inicial");
}

export interface EscolhaDePeca {
  readonly elemento: HTMLElement;
  /** Peça escolhida no momento. */
  valor(): PecaPedida;
  /**
   * Troca as opções pelas peças da configuração. Mantém a escolha se a peça
   * continua existindo; senão volta à inicial. Não chama `aoEscolher`.
   */
  oferecer(opcoes: readonly PecaPedida[]): void;
}

/** `aoEscolher` recebe a peça quando o usuário troca a escolha. */
export function criarEscolhaDePeca(aoEscolher: (pedida: PecaPedida) => void): EscolhaDePeca {
  const elemento = document.createElement("label");
  elemento.className = "escolha-de-peca";
  const texto = document.createElement("span");
  texto.textContent = "Peça";
  const lista = document.createElement("select");
  lista.id = "escolha-de-peca";

  let atual: PecaPedida = PECA_INICIAL;
  let oferecidas: readonly string[] = [];

  const oferecer = (opcoes: readonly PecaPedida[]): void => {
    const proxima = escolhaEntre(atual, opcoes);
    const valores = opcoes.map(valorDaPedida);
    // Mesmas opções na mesma ordem: não mexe no DOM (a lista pode estar aberta).
    const mudou =
      valores.length !== oferecidas.length || valores.some((v, i) => v !== oferecidas[i]);
    if (mudou) {
      lista.replaceChildren(
        ...opcoes.map((pedida) => {
          const opcao = document.createElement("option");
          opcao.value = valorDaPedida(pedida);
          opcao.textContent = rotuloDaPedida(pedida);
          return opcao;
        }),
      );
      oferecidas = valores;
    }
    atual = proxima;
    lista.value = valorDaPedida(atual);
  };
  oferecer(PECAS_SEM_CONFIGURACAO);

  lista.addEventListener("change", () => {
    const escolhida = pedidaComValor(lista.value);
    if (escolhida === undefined || !oferecidas.includes(valorDaPedida(escolhida))) {
      // Valor adulterado no DOM: volta para a última escolha válida.
      lista.value = valorDaPedida(atual);
      return;
    }
    if (valorDaPedida(escolhida) === valorDaPedida(atual)) return;
    atual = escolhida;
    aoEscolher(escolhida);
  });
  elemento.append(texto, lista);
  return { elemento, valor: () => atual, oferecer };
}
