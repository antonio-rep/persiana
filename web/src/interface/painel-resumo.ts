/**
 * Painel de resumo e custo. Camada de DOM; o conteúdo vem de resumo.ts.
 * Texto só por `textContent`.
 */
import type { LimiteDoProjeto } from "./limites";
import type { GrupoDoResumo } from "./resumo";

export interface PainelDeResumo {
  readonly elemento: HTMLElement;
  /**
   * `undefined`: não há persiana calculada (campos com erro ou medidas que não fecham).
   * Com persiana, os limites do projeto vão sempre acima dos grupos (D59).
   */
  mostrar(
    conteudo:
      | { readonly limites: readonly LimiteDoProjeto[]; readonly grupos: readonly GrupoDoResumo[] }
      | undefined,
  ): void;
}

export const ID_DO_TITULO_DO_RESUMO = "resumo-titulo";
export const ID_DO_TITULO_DOS_LIMITES = "limites-titulo";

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
  // Limites do projeto: não é erro de campo, não se fecha e não depende de limiar.
  const limites = document.createElement("section");
  limites.className = "limites";
  limites.setAttribute("aria-labelledby", ID_DO_TITULO_DOS_LIMITES);
  limites.hidden = true;
  const tituloDosLimites = document.createElement("h3");
  tituloDosLimites.id = ID_DO_TITULO_DOS_LIMITES;
  tituloDosLimites.textContent = "Limites deste projeto";
  const listaDeLimites = document.createElement("ul");
  limites.append(tituloDosLimites, listaDeLimites);
  const grupos = document.createElement("div");
  grupos.className = "grupos";
  elemento.append(titulo, vazio, limites, grupos);

  const mostrar: PainelDeResumo["mostrar"] = (conteudo): void => {
    if (conteudo === undefined) {
      grupos.replaceChildren();
      listaDeLimites.replaceChildren();
      limites.hidden = true;
      vazio.hidden = false;
      return;
    }
    vazio.hidden = true;
    listaDeLimites.replaceChildren(
      ...conteudo.limites.map((limite) => {
        const item = document.createElement("li");
        item.id = `limite-${limite.id}`;
        const nome = document.createElement("strong");
        nome.textContent = `${limite.titulo}.`;
        item.append(nome, ` ${limite.texto}`);
        return item;
      }),
    );
    limites.hidden = conteudo.limites.length === 0;
    grupos.replaceChildren(
      ...conteudo.grupos.map((grupo) => {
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
