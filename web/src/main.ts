import { PROVA_VOLUME_ESPERADO } from "./geometria/manifold-prova";
import { ehResposta } from "./geometria/protocolo";
import type { Pedido } from "./geometria/protocolo";
import { VERSAO_ESQUEMA } from "./nucleo/versao";

const raiz = document.querySelector<HTMLElement>("#app");
if (raiz === null) {
  throw new Error("elemento #app ausente em index.html");
}

const titulo = document.createElement("p");
titulo.textContent = `Persiana 3D — esquema ${VERSAO_ESQUEMA}`;
const estado = document.createElement("p");
estado.id = "estado-geometria";
estado.textContent = "Geometria: carregando…";
raiz.replaceChildren(titulo, estado);

const worker = new Worker(new URL("./geometria/worker.ts", import.meta.url), {
  type: "module",
});

const ID_PROVA = 1;

worker.addEventListener("message", (evento: MessageEvent<unknown>) => {
  const resposta = evento.data;
  if (!ehResposta(resposta)) {
    estado.textContent = "Geometria: resposta inválida do worker";
    return;
  }
  if (resposta.tipo === "erro") {
    estado.textContent = `Geometria: erro — ${resposta.mensagem}`;
    return;
  }
  if (resposta.id !== ID_PROVA) {
    return;
  }
  const confere = Math.abs(resposta.volume - PROVA_VOLUME_ESPERADO) < 1e-6;
  estado.textContent =
    `Geometria: ${confere ? "ok" : "volume inesperado"} — ` +
    `volume ${resposta.volume.toFixed(3)} mm³, ` +
    `${resposta.triangulos} triângulos, ` +
    `${resposta.milissegundos.toFixed(0)} ms`;
});

worker.addEventListener("error", (evento) => {
  estado.textContent = `Geometria: falha no worker — ${evento.message}`;
});

const pedido: Pedido = { tipo: "prova", id: ID_PROVA };
worker.postMessage(pedido);
