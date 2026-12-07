/// <reference lib="webworker" />
// Endereço do manifold.wasm emitido pelo build: sempre da mesma origem da página.
import urlWasm from "manifold-3d/manifold.wasm?url";
import { carregarManifold, solidoDeProva } from "./manifold";
import { ehPedido } from "./protocolo";
import type { Resposta } from "./protocolo";

const contexto = self as unknown as DedicatedWorkerGlobalScope;

function responder(resposta: Resposta): void {
  contexto.postMessage(resposta);
}

function textoDoErro(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro);
}

contexto.addEventListener("message", (evento: MessageEvent<unknown>) => {
  const pedido = evento.data;
  if (!ehPedido(pedido)) {
    responder({ tipo: "erro", id: -1, mensagem: "pedido inválido" });
    return;
  }
  const inicio = performance.now();
  carregarManifold(urlWasm)
    .then((m) => {
      const r = solidoDeProva(m);
      responder({
        tipo: "prova",
        id: pedido.id,
        volume: r.volume,
        triangulos: r.triangulos,
        genero: r.genero,
        milissegundos: performance.now() - inicio,
      });
    })
    .catch((erro: unknown) => {
      responder({ tipo: "erro", id: pedido.id, mensagem: textoDoErro(erro) });
    });
});
