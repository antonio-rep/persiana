// Desligamento de emergência do service worker da Persiana 3D. Ver D61 e P29.
//
// Publicado como `sw.js` no lugar do normal (build com PERSIANA_SW=desligar)
// quando o normal estiver servindo uma versão quebrada. O navegador confere o
// `sw.js` na rede a cada visita; ao achar este, ele: assume na hora, apaga os
// caches desta aplicação, desregistra-se e recarrega as janelas pela rede.
//
// Regras deste arquivo, porque se ele quebrar não há conserto remoto:
// - nada roda ao carregar além de registrar os dois ouvintes;
// - cada etapa tem o seu próprio tratamento de falha, e nenhuma promessa
//   entregue ao navegador rejeita;
// - sem ouvinte de `fetch`: todo pedido vai direto para a rede;
// - sem importar script, sem buscar nada na rede, sem avaliar texto como código;
// - sem assumir janelas que não eram desta aplicação e sem listar janelas não
//   controladas: a página continua registrando `./sw.js`, e a janela recém
//   recarregada (não controlada) não pode ser recarregada de novo.
"use strict";

/** A origem é dividida com outras páginas: só os caches desta aplicação. */
const PREFIXO = "persiana-3d:";

function ignorar() {
  // falha de uma etapa não impede as outras
}

async function apagarUmCache(nome) {
  try {
    await self.caches.delete(nome);
  } catch (erro) {
    ignorar(erro);
  }
}

async function apagarCaches() {
  try {
    const nomes = await self.caches.keys();
    await Promise.all(
      Array.from(nomes)
        .filter((nome) => typeof nome === "string" && nome.startsWith(PREFIXO))
        .map(apagarUmCache),
    );
  } catch (erro) {
    ignorar(erro);
  }
}

async function desregistrar() {
  try {
    await self.registration.unregister();
  } catch (erro) {
    ignorar(erro);
  }
}

async function recarregarUmaJanela(janela) {
  try {
    await janela.navigate(janela.url);
  } catch (erro) {
    ignorar(erro);
  }
}

/** Só as janelas que este service worker controla (o padrão de `matchAll`). */
async function recarregarJanelas() {
  try {
    const janelas = await self.clients.matchAll({ type: "window" });
    await Promise.all(Array.from(janelas).map(recarregarUmaJanela));
  } catch (erro) {
    ignorar(erro);
  }
}

async function desligar() {
  // As duas primeiras partem juntas: uma que demore não segura a outra.
  const limpeza = apagarCaches();
  const desregistro = desregistrar();
  await limpeza;
  await desregistro;
  // Por último: a janela recarregada já não encontra cache nem registro.
  await recarregarJanelas();
}

self.addEventListener("install", () => {
  // Assume sem esperar as abas da versão quebrada fecharem.
  try {
    Promise.resolve(self.skipWaiting()).catch(ignorar);
  } catch (erro) {
    ignorar(erro);
  }
});

self.addEventListener("activate", (evento) => {
  try {
    evento.waitUntil(desligar().catch(ignorar));
  } catch (erro) {
    ignorar(erro);
  }
});
