/**
 * Lista de erros e avisos no topo do painel, com um botão por campo envolvido.
 * Camada de DOM; as regras estão em diagnostico.ts. Texto só por `textContent`.
 */
import { nomeLegivel } from "./diagnostico";
import type { Problema } from "./diagnostico";

export interface ListaDeProblemas {
  readonly elemento: HTMLElement;
  mostrar(problemas: readonly Problema[]): void;
}

const TITULO = { erro: "Erro", aviso: "Aviso" } as const;

/**
 * @param aoIr chamado com o nome do campo (`secao.chave` ou `nome`) quando o
 *             usuário pede para ir até ele
 */
export function criarListaDeProblemas(aoIr: (campo: string) => void): ListaDeProblemas {
  const elemento = document.createElement("section");
  elemento.className = "problemas";
  elemento.setAttribute("aria-label", "Erros e avisos");
  // Região viva "educada": muda enquanto se digita, não deve interromper.
  elemento.setAttribute("role", "status");
  const lista = document.createElement("ul");
  const vazio = document.createElement("p");
  vazio.className = "sem-problemas";
  vazio.textContent = "Sem erros nem avisos.";
  elemento.append(vazio, lista);

  const mostrar = (problemas: readonly Problema[]): void => {
    const itens = problemas.map((problema) => {
      const item = document.createElement("li");
      item.dataset["tipo"] = problema.tipo;
      const tipo = document.createElement("strong");
      tipo.textContent = `${TITULO[problema.tipo]}: `;
      const texto = document.createElement("span");
      texto.textContent = problema.texto;
      item.append(tipo, texto);
      if (problema.campos.length > 0) {
        const atalhos = document.createElement("p");
        atalhos.className = "atalhos";
        atalhos.append("Ver: ");
        for (const campo of problema.campos) {
          const botao = document.createElement("button");
          botao.type = "button";
          botao.textContent = nomeLegivel(campo);
          botao.addEventListener("click", () => {
            aoIr(campo);
          });
          atalhos.append(botao);
        }
        item.append(atalhos);
      }
      return item;
    });
    lista.replaceChildren(...itens);
    vazio.hidden = itens.length > 0;
  };

  return { elemento, mostrar };
}
