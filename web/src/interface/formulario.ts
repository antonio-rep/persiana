/**
 * Formulário de configuração: cria os elementos a partir de
 * `secoesDoFormulario()`. Camada fina; as regras estão em modelo-formulario.ts.
 *
 * Todo texto entra por propriedade (`textContent`, `value`), nunca como HTML.
 */
import type { Config } from "../nucleo/config";
import {
  ID_DO_NOME,
  MAX_CARACTERES_NOME,
  montarEntrada,
  secoesDoFormulario,
  textosDaConfig,
} from "./modelo-formulario";
import type { CampoDoFormulario, SecaoDoFormulario } from "./modelo-formulario";

export interface Formulario {
  readonly elemento: HTMLFormElement;
  /** O que está digitado agora, no formato que `validarConfig` recebe. */
  entrada(): Record<string, unknown>;
}

/** Espera sem digitação antes de avisar a mudança. */
const ESPERA_MS = 300;

function criar<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  classe?: string,
  texto?: string,
): HTMLElementTagNameMap[K] {
  const elemento = document.createElement(tag);
  if (classe !== undefined) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function criarCampo(campo: CampoDoFormulario, texto: string): {
  linha: HTMLElement;
  entrada: HTMLInputElement;
} {
  const linha = criar("div", "campo");
  const rotulo = criar("label", undefined, campo.rotulo);
  rotulo.htmlFor = campo.id;

  const entrada = criar("input");
  entrada.type = "text";
  entrada.id = campo.id;
  entrada.name = campo.nome;
  entrada.value = texto;
  entrada.inputMode = campo.limite.inteiro === true ? "numeric" : "decimal";
  entrada.autocomplete = "off";
  entrada.spellcheck = false;
  entrada.maxLength = 16;
  entrada.required = true;

  const dica = criar("p", "dica", campo.intervalo);
  dica.id = `${campo.id}-dica`;
  const descritos = [dica.id];
  linha.append(rotulo, entrada, dica);
  if (campo.ajuda !== undefined) {
    const ajuda = criar("p", "ajuda", campo.ajuda);
    ajuda.id = `${campo.id}-ajuda`;
    descritos.push(ajuda.id);
    linha.append(ajuda);
  }
  entrada.setAttribute("aria-describedby", descritos.join(" "));
  return { linha, entrada };
}

function criarSecao(
  secao: SecaoDoFormulario,
  textos: ReadonlyMap<string, string>,
  entradas: Map<string, HTMLInputElement>,
  aberta: boolean,
): HTMLElement {
  const bloco = criar("details", "secao");
  bloco.id = secao.id;
  bloco.open = aberta;
  bloco.append(criar("summary", undefined, secao.titulo));
  const corpo = criar("div", "campos");
  for (const campo of secao.campos) {
    const { linha, entrada } = criarCampo(campo, textos.get(campo.nome) ?? "");
    entradas.set(campo.nome, entrada);
    corpo.append(linha);
  }
  bloco.append(corpo);
  return bloco;
}

/**
 * @param inicial valores mostrados ao abrir
 * @param aoMudar chamado com a entrada montada, depois de uma pausa na digitação
 */
export function criarFormulario(
  inicial: Config,
  aoMudar: (entrada: Record<string, unknown>) => void,
): Formulario {
  const elemento = criar("form", "formulario");
  elemento.noValidate = true;
  elemento.setAttribute("aria-label", "Configuração da persiana");
  // Enter em um campo não envia nada: não há para onde enviar.
  elemento.addEventListener("submit", (evento) => {
    evento.preventDefault();
  });

  const linhaNome = criar("div", "campo campo-nome");
  const rotuloNome = criar("label", undefined, "Nome do projeto");
  rotuloNome.htmlFor = ID_DO_NOME;
  const nome = criar("input");
  nome.type = "text";
  nome.id = ID_DO_NOME;
  nome.name = "nome";
  nome.value = inicial.nome;
  nome.maxLength = MAX_CARACTERES_NOME;
  nome.autocomplete = "off";
  nome.spellcheck = false;
  nome.required = true;
  const dicaNome = criar("p", "dica", "Sem espaços, pontos nem barras; vira nome de arquivo.");
  dicaNome.id = `${ID_DO_NOME}-dica`;
  nome.setAttribute("aria-describedby", dicaNome.id);
  linhaNome.append(rotuloNome, nome, dicaNome);
  elemento.append(linhaNome);

  const entradas = new Map<string, HTMLInputElement>();
  const textos = textosDaConfig(inicial);
  secoesDoFormulario().forEach((secao, i) => {
    elemento.append(criarSecao(secao, textos, entradas, i === 0));
  });

  const entrada = (): Record<string, unknown> => {
    const digitado = new Map<string, string>();
    for (const [campo, elementoDoCampo] of entradas) digitado.set(campo, elementoDoCampo.value);
    return montarEntrada(nome.value, digitado);
  };

  let espera: ReturnType<typeof setTimeout> | undefined;
  elemento.addEventListener("input", () => {
    if (espera !== undefined) clearTimeout(espera);
    espera = setTimeout(() => {
      espera = undefined;
      aoMudar(entrada());
    }, ESPERA_MS);
  });

  return { elemento, entrada };
}
