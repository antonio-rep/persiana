/**
 * Formulário de configuração: cria os elementos a partir de
 * `secoesDoFormulario()`. Camada fina; as regras estão em modelo-formulario.ts
 * e diagnostico.ts.
 *
 * Todo texto entra por propriedade (`textContent`, `value`), nunca como HTML.
 */
import type { Config } from "../nucleo/config";
import { CAMPO_NOME, contagemDeErros, errosPorSecao } from "./diagnostico";
import type { Diagnostico } from "./diagnostico";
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
  /** Marca campos e seções conforme o diagnóstico. */
  mostrar(diagnostico: Diagnostico): void;
  /** Abre a seção do campo e põe o foco nele. Campo desconhecido: não faz nada. */
  focar(campo: string): void;
  /**
   * Troca todos os valores pelos de uma configuração já validada e cancela o
   * aviso de mudança que estiver esperando. Não chama `aoMudar`.
   */
  preencher(config: Config): void;
}

/** Espera sem digitação antes de avisar a mudança. */
const ESPERA_MS = 300;

/** O que o formulário guarda de cada campo para poder marcar e focar. */
interface CampoNaTela {
  readonly entrada: HTMLInputElement;
  /** Parágrafo do erro, sempre presente; vazio e escondido quando não há erro. */
  readonly erro: HTMLElement;
  /** Ids fixos do `aria-describedby` (dica e ajuda), sem o do erro. */
  readonly descritos: readonly string[];
  readonly secao: HTMLDetailsElement | undefined;
}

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

function criarErro(idDoCampo: string): HTMLElement {
  const erro = criar("p", "erro");
  erro.id = `${idDoCampo}-erro`;
  erro.hidden = true;
  return erro;
}

function criarCampo(
  campo: CampoDoFormulario,
  texto: string,
  secao: HTMLDetailsElement,
): { linha: HTMLElement; naTela: CampoNaTela } {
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
  const erro = criarErro(campo.id);
  linha.append(rotulo, entrada, dica, erro);
  if (campo.ajuda !== undefined) {
    const ajuda = criar("p", "ajuda", campo.ajuda);
    ajuda.id = `${campo.id}-ajuda`;
    descritos.push(ajuda.id);
    linha.append(ajuda);
  }
  entrada.setAttribute("aria-describedby", descritos.join(" "));
  return { linha, naTela: { entrada, erro, descritos, secao } };
}

interface SecaoNaTela {
  readonly bloco: HTMLDetailsElement;
  readonly contagem: HTMLElement;
}

function criarSecao(
  secao: SecaoDoFormulario,
  textos: ReadonlyMap<string, string>,
  campos: Map<string, CampoNaTela>,
  aberta: boolean,
): SecaoNaTela {
  const bloco = criar("details", "secao");
  bloco.id = secao.id;
  bloco.open = aberta;
  const resumo = criar("summary");
  const contagem = criar("span", "contagem");
  contagem.hidden = true;
  resumo.append(criar("span", "titulo", secao.titulo), contagem);
  bloco.append(resumo);
  const corpo = criar("div", "campos");
  for (const campo of secao.campos) {
    const { linha, naTela } = criarCampo(campo, textos.get(campo.nome) ?? "", bloco);
    campos.set(campo.nome, naTela);
    corpo.append(linha);
  }
  bloco.append(corpo);
  return { bloco, contagem };
}

function marcar(campo: CampoNaTela, erro: string | undefined, envolvido: boolean): void {
  const { entrada } = campo;
  if (erro !== undefined) {
    campo.erro.textContent = erro;
    campo.erro.hidden = false;
    entrada.setAttribute("aria-invalid", "true");
    entrada.setAttribute("aria-describedby", [campo.erro.id, ...campo.descritos].join(" "));
  } else {
    campo.erro.textContent = "";
    campo.erro.hidden = true;
    entrada.removeAttribute("aria-invalid");
    entrada.setAttribute("aria-describedby", campo.descritos.join(" "));
  }
  if (envolvido) entrada.dataset["estado"] = "envolvido";
  else delete entrada.dataset["estado"];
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

  const campos = new Map<string, CampoNaTela>();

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
  const erroNome = criarErro(ID_DO_NOME);
  linhaNome.append(rotuloNome, nome, dicaNome, erroNome);
  elemento.append(linhaNome);
  campos.set(CAMPO_NOME, {
    entrada: nome,
    erro: erroNome,
    descritos: [dicaNome.id],
    secao: undefined,
  });

  const secoes = new Map<string, SecaoNaTela>();
  const textos = textosDaConfig(inicial);
  secoesDoFormulario().forEach((secao, i) => {
    const naTela = criarSecao(secao, textos, campos, i === 0);
    secoes.set(secao.secao, naTela);
    elemento.append(naTela.bloco);
  });

  const entrada = (): Record<string, unknown> => {
    const digitado = new Map<string, string>();
    for (const [campo, naTela] of campos) {
      if (campo !== CAMPO_NOME) digitado.set(campo, naTela.entrada.value);
    }
    return montarEntrada(nome.value, digitado);
  };

  const mostrar = (diagnostico: Diagnostico): void => {
    for (const [campo, naTela] of campos) {
      marcar(naTela, diagnostico.porCampo.get(campo), diagnostico.envolvidos.has(campo));
    }
    const porSecao = errosPorSecao(diagnostico);
    for (const [secao, naTela] of secoes) {
      const texto = contagemDeErros(porSecao.get(secao) ?? 0);
      naTela.contagem.textContent = texto;
      naTela.contagem.hidden = texto === "";
    }
  };

  const focar = (campo: string): void => {
    const naTela = campos.get(campo);
    if (naTela === undefined) return;
    if (naTela.secao !== undefined) naTela.secao.open = true;
    naTela.entrada.focus();
    naTela.entrada.select();
  };

  let espera: ReturnType<typeof setTimeout> | undefined;
  elemento.addEventListener("input", () => {
    if (espera !== undefined) clearTimeout(espera);
    espera = setTimeout(() => {
      espera = undefined;
      aoMudar(entrada());
    }, ESPERA_MS);
  });

  const preencher = (config: Config): void => {
    // Monta todos os textos antes de tocar na tela: se a config não servir,
    // `textosDaConfig` lança e o formulário fica como estava.
    const novos = textosDaConfig(config);
    if (espera !== undefined) {
      clearTimeout(espera);
      espera = undefined;
    }
    nome.value = config.nome;
    for (const [campo, naTela] of campos) {
      if (campo === CAMPO_NOME) continue;
      const texto = novos.get(campo);
      if (texto === undefined) throw new Error(`config sem ${campo}`);
      naTela.entrada.value = texto;
    }
  };

  return { elemento, entrada, mostrar, focar, preencher };
}
