/**
 * Painel de resumo e custo. Camada de DOM; o conteúdo vem de resumo.ts.
 * Texto só por `textContent`.
 */
import type { GrupoDoResumo } from "./resumo";

export interface PainelDeResumo {
  readonly elemento: HTMLElement;
  /** `undefined`: não há persiana calculada (campos com erro ou medidas que não fecham). */
  mostrar(grupos: readonly GrupoDoResumo[] | undefined): void;
}

export const ID_DO_TITULO_DO_RESUMO = "resumo-titulo";

export function criarPainelDeResumo(): PainelDeResumo {
  const elemento = document.createElement("section");
  elemento.className = "resumo";
  elemento.setAttribute("aria-labelledby", ID_DO_TITULO_DO_RESUMO);
  const titulo = document.createElement("h2");
  titulo.id = ID_DO_TITULO_DO_RESUMO;
  titulo.textContent = "Resumo e custo";
  const vazio = document.createElement("p");
  vazio.className = "sem-resumo";
  vazio.textContent = "Corrija os erros da lista para ver o resumo e o custo.";
  vazio.hidden = true;
  const grupos = document.createElement("div");
  grupos.className = "grupos";
  elemento.append(titulo, vazio, grupos);

  const mostrar = (conteudo: readonly GrupoDoResumo[] | undefined): void => {
    if (conteudo === undefined) {
      grupos.replaceChildren();
      vazio.hidden = false;
      return;
    }
    vazio.hidden = true;
    grupos.replaceChildren(
      ...conteudo.map((grupo) => {
        const bloco = document.createElement("section");
        bloco.className = "grupo";
        bloco.id = `resumo-${grupo.id}`;
        const cabecalho = document.createElement("h3");
        cabecalho.textContent = grupo.titulo;
        const lista = document.createElement("dl");
        for (const item of grupo.itens) {
          const termo = document.createElement("dt");
          termo.textContent = item.rotulo;
          const valor = document.createElement("dd");
          valor.id = `resumo-${grupo.id}-${item.id}`;
          valor.textContent = item.valor;
          lista.append(termo, valor);
        }
        bloco.append(cabecalho, lista);
        return bloco;
      }),
    );
  };

  return { elemento, mostrar };
}
