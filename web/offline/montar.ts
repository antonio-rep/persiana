/**
 * Monta o `sw.js` do build a partir do modelo: lista dos arquivos e versão
 * calculada do conteúdo deles. Sem acesso a disco: quem chama entrega o modelo
 * e os arquivos. Ver D61.
 */
import { createHash } from "node:crypto";

export interface ArquivoDoBuild {
  /** Caminho relativo à pasta do site, com `/`. */
  nome: string;
  conteudo: string | Uint8Array;
}

export const NOME_DO_SERVICE_WORKER = "sw.js";
export const MARCA_DA_VERSAO = '"__VERSAO__"';
export const MARCA_DOS_ARQUIVOS = '["__ARQUIVOS__"]';
/** A página tem de estar na lista: é o que abre sem rede. */
export const PAGINA = "index.html";

/** Caminho relativo simples, sem `..`, sem barra inicial, sem barra invertida. */
const NOME_ACEITO = /^(?:[A-Za-z0-9_-][A-Za-z0-9._-]*\/)*[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

/** O que entra no cache: tudo, menos mapas de código e o próprio service worker. */
export function entraNoCache(nome: string): boolean {
  return !nome.endsWith(".map") && nome !== NOME_DO_SERVICE_WORKER;
}

function sha256(conteudo: string | Uint8Array): string {
  return createHash("sha256").update(conteudo).digest("hex");
}

/** Muda quando muda o nome ou o conteúdo de qualquer arquivo guardado. */
export function versaoDosArquivos(arquivos: readonly ArquivoDoBuild[]): string {
  const total = createHash("sha256");
  for (const arquivo of [...arquivos].sort((a, b) => (a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : 0))) {
    total.update(`${arquivo.nome}\0${sha256(arquivo.conteudo)}\n`);
  }
  return total.digest("hex").slice(0, 16);
}

/**
 * O texto de `sw.js`. Lança se o modelo não tiver as duas marcas uma vez cada,
 * se faltar a página, ou se algum nome não for um caminho relativo simples.
 */
export function montarServiceWorker(modelo: string, arquivos: readonly ArquivoDoBuild[]): string {
  for (const marca of [MARCA_DA_VERSAO, MARCA_DOS_ARQUIVOS]) {
    if (modelo.split(marca).length !== 2) {
      throw new Error(`modelo do service worker sem a marca ${marca} exatamente uma vez`);
    }
  }
  const guardados = arquivos.filter((arquivo) => entraNoCache(arquivo.nome));
  const nomes = guardados.map((arquivo) => arquivo.nome).sort();
  for (const nome of nomes) {
    if (!NOME_ACEITO.test(nome)) throw new Error(`nome de arquivo do build não aceito: ${nome}`);
  }
  if (new Set(nomes).size !== nomes.length) throw new Error("arquivo do build repetido");
  if (!nomes.includes(PAGINA)) throw new Error(`o build não tem ${PAGINA}`);
  return modelo
    .replace(MARCA_DA_VERSAO, () => JSON.stringify(versaoDosArquivos(guardados)))
    .replace(MARCA_DOS_ARQUIVOS, () => JSON.stringify(nomes));
}

// --- desligamento de emergência (D61, P29) ---

/** Variável de ambiente que escolhe qual `sw.js` o build emite. */
export const VARIAVEL_DO_MODO = "PERSIANA_SW";
export type ModoDoServiceWorker = "normal" | "desligamento";
/** Valor da variável que pede o desligamento. Qualquer outro texto é recusado. */
export const VALOR_QUE_DESLIGA = "desligar";
/** Arquivo do modelo de cada modo, em `web/offline/`. */
export const MODELO_DO_MODO: Readonly<Record<ModoDoServiceWorker, string>> = {
  normal: "sw-modelo.js",
  desligamento: "sw-desligamento.js",
};

/**
 * Sem a variável (ou vazia, ou `normal`): o service worker normal. `desligar`:
 * o de desligamento. Outro valor lança, para um erro de digitação não publicar
 * em silêncio o modo que não se queria.
 */
export function modoDoServiceWorker(valor: string | undefined): ModoDoServiceWorker {
  if (valor === undefined || valor === "" || valor === "normal") return "normal";
  if (valor === VALOR_QUE_DESLIGA) return "desligamento";
  throw new Error(
    `${VARIAVEL_DO_MODO} com valor não aceito: use "${VALOR_QUE_DESLIGA}", "normal" ou não defina`,
  );
}

/** O que o texto do desligamento tem de ter, e o que não pode ter. */
const EXIGIDO_NO_DESLIGAMENTO: readonly RegExp[] = [
  /addEventListener\("install"/,
  /addEventListener\("activate"/,
  /\.skipWaiting\(\)/,
  /\.registration\.unregister\(\)/,
  /\.caches\.delete\(/,
  /"persiana-3d:"/,
];
const PROIBIDO_NO_DESLIGAMENTO =
  /addEventListener\(\s*["'`]fetch|onfetch|importScripts|\bimport\b|\bexport\b|\beval\b|new Function|\bfetch\(|XMLHttpRequest|WebSocket|includeUncontrolled|\.claim\(|https?:\/\/|__[A-Z]+__/;

/**
 * O texto de `sw.js` no modo de desligamento: o modelo, sem troca nenhuma.
 * Lança se o modelo não parecer o de desligamento (arquivo trocado ou editado
 * sem cuidado): melhor o build falhar do que publicar um `sw.js` que não desliga.
 */
export function montarDesligamento(modelo: string): string {
  for (const exigido of EXIGIDO_NO_DESLIGAMENTO) {
    if (!exigido.test(modelo)) throw new Error(`modelo de desligamento sem ${exigido.source}`);
  }
  const proibido = PROIBIDO_NO_DESLIGAMENTO.exec(modelo);
  if (proibido !== null) throw new Error(`modelo de desligamento com ${proibido[0]}`);
  return modelo;
}

export interface ServiceWorkerDoBuild {
  modo: ModoDoServiceWorker;
  texto: string;
}

/**
 * O `sw.js` do build conforme o valor da variável de ambiente. `lerModelo`
 * recebe o nome do arquivo do modelo (em `web/offline/`) e devolve o texto.
 */
export function montarServiceWorkerDoBuild(
  valorDaVariavel: string | undefined,
  lerModelo: (arquivo: string) => string,
  arquivos: readonly ArquivoDoBuild[],
): ServiceWorkerDoBuild {
  const modo = modoDoServiceWorker(valorDaVariavel);
  const modelo = lerModelo(MODELO_DO_MODO[modo]);
  const texto = modo === "normal" ? montarServiceWorker(modelo, arquivos) : montarDesligamento(modelo);
  return { modo, texto };
}
