/**
 * Controle da pose das lâminas: três botões (fechada, aberta, recolhida) e um
 * cursor para parar em qualquer ponto. Só DOM; as regras estão em
 * cena/animacao.ts (D39). Texto só por `textContent` e atributos.
 */
import { T_DA_POSE, limitarT, poseComNome, textoDaPose } from "../cena/animacao";
import type { NomeDaPose } from "../cena/animacao";

export interface ControleDePose {
  readonly elemento: HTMLElement;
  /** Põe botões e cursor no estado de `t` (0 a 1). Não avisa ninguém. */
  mostrar(t: number): void;
}

/** Divisões do cursor: as três poses caem em valores inteiros (0, 25 e 100). */
const DIVISOES = 100;

const BOTOES: readonly (readonly [NomeDaPose, string, string])[] = [
  ["fechada", "Fechada", "Lâminas inclinadas, fechando a vista"],
  ["aberta", "Aberta", "Lâminas na horizontal"],
  ["recolhida", "Recolhida", "Lâminas empilhadas no alto"],
];

/**
 * `aoEscolher` recebe a pose do botão clicado; `aoArrastar` recebe o `t` do
 * cursor a cada movimento feito pelo usuário.
 */
export function criarControleDePose(
  aoEscolher: (pose: NomeDaPose) => void,
  aoArrastar: (t: number) => void,
): ControleDePose {
  const elemento = document.createElement("div");
  elemento.className = "grupo pose";
  elemento.setAttribute("role", "group");
  elemento.setAttribute("aria-label", "Posição das lâminas");

  const botoes = BOTOES.map(([pose, texto, dica]) => {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = texto;
    botao.title = dica;
    botao.dataset["pose"] = pose;
    botao.addEventListener("click", () => {
      aoEscolher(pose);
    });
    elemento.append(botao);
    return botao;
  });

  const cursor = document.createElement("input");
  cursor.type = "range";
  cursor.min = "0";
  cursor.max = String(DIVISOES);
  cursor.step = "1";
  cursor.setAttribute("aria-label", "Posição das lâminas, de fechada a recolhida");
  cursor.addEventListener("input", () => {
    aoArrastar(limitarT(Number(cursor.value) / DIVISOES));
  });
  elemento.append(cursor);

  const mostrar = (t: number): void => {
    const u = limitarT(t);
    const pose = poseComNome(u);
    for (const botao of botoes) {
      botao.setAttribute("aria-pressed", String(botao.dataset["pose"] === pose));
    }
    cursor.value = String(Math.round(u * DIVISOES));
    const texto = textoDaPose(u);
    cursor.setAttribute("aria-valuetext", texto);
    cursor.title = texto;
  };
  mostrar(T_DA_POSE.fechada);

  return { elemento, mostrar };
}
