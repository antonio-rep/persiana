// Service worker da Persiana 3D: deixa a página abrir sem internet. Ver D61.
//
// Script clássico, sem importar nada. O build troca as duas marcas abaixo pela
// versão e pela lista dos arquivos do próprio build; nada mais é guardado.
"use strict";

const PREFIXO = "persiana-3d:";
const VERSAO = "__VERSAO__";
/** Caminhos relativos à pasta da aplicação. */
const ARQUIVOS = ["__ARQUIVOS__"];
const PAGINA = "index.html";
/** Sem resposta da rede neste tempo, a navegação usa a página guardada. */
const LIMITE_DA_REDE_MS = 3000;

const CACHE = PREFIXO + VERSAO;
const ESCOPO = new URL(self.registration.scope);
const GUARDADOS = new Set(ARQUIVOS.map((arquivo) => new URL(arquivo, ESCOPO).href));

/** Só resposta completa e da própria origem entra no cache. */
function serve(resposta) {
  return resposta.ok && resposta.type === "basic" && !resposta.redirected;
}

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    (async () => {
      // `cache: "reload"`: busca na rede, não no cache HTTP do navegador.
      const respostas = await Promise.all(
        ARQUIVOS.map((arquivo) => fetch(new Request(new URL(arquivo, ESCOPO).href, { cache: "reload" }))),
      );
      // Tudo ou nada: uma falha e a versão anterior continua valendo.
      if (!respostas.every(serve)) throw new Error("arquivo do build indisponível");
      const cache = await caches.open(CACHE);
      await Promise.all(
        ARQUIVOS.map((arquivo, i) => cache.put(new URL(arquivo, ESCOPO).href, respostas[i])),
      );
    })(),
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    (async () => {
      // A origem é dividida com outras páginas: só os caches desta aplicação.
      const nomes = await caches.keys();
      await Promise.all(
        nomes
          .filter((nome) => nome.startsWith(PREFIXO) && nome !== CACHE)
          .map((nome) => caches.delete(nome)),
      );
    })(),
  );
});

async function doCache(endereco) {
  const cache = await caches.open(CACHE);
  return cache.match(endereco);
}

/** Rede primeiro, com limite de tempo; sem ela, a página guardada. */
async function navegar(pedido) {
  const pagina = new URL(PAGINA, ESCOPO).href;
  let relogio;
  const limite = new Promise((resolver) => {
    relogio = setTimeout(() => resolver(undefined), LIMITE_DA_REDE_MS);
  });
  try {
    const daRede = await Promise.race([fetch(pedido), limite]);
    if (daRede !== undefined && serve(daRede)) return daRede;
  } catch {
    // sem rede: segue para o guardado
  } finally {
    clearTimeout(relogio);
  }
  const guardada = await doCache(pagina);
  if (guardada !== undefined) return guardada;
  return fetch(pedido);
}

/** O guardado primeiro: o nome do arquivo traz o hash do conteúdo. */
async function arquivo(pedido) {
  const guardado = await doCache(pedido.url);
  if (guardado !== undefined) return guardado;
  return fetch(pedido);
}

self.addEventListener("fetch", (evento) => {
  const pedido = evento.request;
  if (pedido.method !== "GET") return;
  const url = new URL(pedido.url);
  // Outra origem ou fora da pasta da aplicação: não é com este service worker.
  if (url.origin !== ESCOPO.origin || !url.pathname.startsWith(ESCOPO.pathname)) return;
  if (pedido.mode === "navigate") {
    // Só a página da aplicação; outro endereço da pasta segue para a rede.
    const semPagina = url.pathname === ESCOPO.pathname;
    if (semPagina || url.pathname === ESCOPO.pathname + PAGINA) {
      evento.respondWith(navegar(pedido));
    }
    return;
  }
  if (url.search === "" && GUARDADOS.has(url.origin + url.pathname)) {
    evento.respondWith(arquivo(pedido));
  }
});
