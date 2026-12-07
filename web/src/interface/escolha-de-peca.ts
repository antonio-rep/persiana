/**
 * Escolha da peça mostrada no modo Peça e baixada em STL (D45). Só DOM; texto
 * só por `textContent` e atributos. A escolha vale para a sessão: não entra
 * no projeto.
 */
import { PECAS } from "../geometria/protocolo";
import type { NomePeca } from "../geometria/protocolo";

/** Nome de cada peça para a tela. O tipo obriga a ter um para cada peça do protocolo. */
export const ROTULO_DA_PECA: Readonly<Record<NomePeca, string>> = {
  ponteira: "Ponteira",
  passador: "Passador",
  tambor: "Tambor",
  roldana: "Roldana",
  sapata: "Sapata",
  cunho: "Cunho",
  suporte_guia: "Suporte da guia",
  teste_suporte: "Teste do suporte",
};

/** Peça com que a página abre. */
export const PECA_INICIAL: NomePeca = "ponteira";

/** Lê o valor de um `<select>` como entrada de fora: só nomes do protocolo valem. */
export function pecaComNome(valor: unknown): NomePeca | undefined {
  return PECAS.find((peca) => peca === valor);
}

export function textoDeGerando(peca: NomePeca): string {
  return `Gerando ${ROTULO_DA_PECA[peca].toLowerCase()}…`;
}

export interface EscolhaDePeca {
  readonly elemento: HTMLElement;
  /** Peça escolhida no momento. */
  valor(): NomePeca;
}

/** `aoEscolher` recebe a peça quando o usuário troca a escolha. */
export function criarEscolhaDePeca(aoEscolher: (peca: NomePeca) => void): EscolhaDePeca {
  const elemento = document.createElement("label");
  elemento.className = "escolha-de-peca";
  const texto = document.createElement("span");
  texto.textContent = "Peça";
  const lista = document.createElement("select");
  lista.id = "escolha-de-peca";
  for (const peca of PECAS) {
    const opcao = document.createElement("option");
    opcao.value = peca;
    opcao.textContent = ROTULO_DA_PECA[peca];
    lista.append(opcao);
  }
  lista.value = PECA_INICIAL;
  let atual: NomePeca = PECA_INICIAL;
  lista.addEventListener("change", () => {
    const escolhida = pecaComNome(lista.value);
    if (escolhida === undefined) {
      // Valor adulterado no DOM: volta para a última escolha válida.
      lista.value = atual;
      return;
    }
    if (escolhida === atual) return;
    atual = escolhida;
    aoEscolher(escolhida);
  });
  elemento.append(texto, lista);
  return { elemento, valor: () => atual };
}
