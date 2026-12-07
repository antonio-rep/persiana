/**
 * Atalhos de página para tela estreita: com tudo empilhado, levam ao 3D, às
 * medidas e ao resumo sem rolar a página inteira. Botões, não links com `#`:
 * o endereço da página fica como está. Ver D60.
 */

export const ATALHOS_DE_PAGINA = [
  { id: "visor", rotulo: "3D" },
  { id: "medidas", rotulo: "Medidas" },
  { id: "resumo", rotulo: "Resumo" },
] as const;

export type IdDoAtalho = (typeof ATALHOS_DE_PAGINA)[number]["id"];

/** Só o que o atalho precisa do elemento de destino. */
export interface AlvoDoAtalho {
  scrollIntoView(opcoes?: ScrollIntoViewOptions): void;
}

/**
 * Rolagem até o destino. Quem pediu menos movimento no sistema vai direto, sem
 * animação.
 */
export function irPara(alvo: AlvoDoAtalho, semAnimacao: boolean): void {
  alvo.scrollIntoView({ behavior: semAnimacao ? "auto" : "smooth", block: "start" });
}

/** Barra de atalhos; o estilo só a mostra em tela estreita. */
export function criarAtalhosDePagina(
  alvos: Readonly<Record<IdDoAtalho, AlvoDoAtalho>>,
  semAnimacao: () => boolean,
): HTMLElement {
  const nav = document.createElement("nav");
  nav.className = "atalhos-de-pagina";
  nav.setAttribute("aria-label", "Partes da página");
  for (const atalho of ATALHOS_DE_PAGINA) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "secundario";
    botao.id = `atalho-${atalho.id}`;
    botao.textContent = atalho.rotulo;
    botao.addEventListener("click", () => {
      irPara(alvos[atalho.id], semAnimacao());
    });
    nav.append(botao);
  }
  return nav;
}
