/// <reference lib="webworker" />
// Endereço do manifold.wasm emitido pelo build: sempre da mesma origem da página.
import urlWasm from "manifold-3d/manifold.wasm?url";
import { calcular } from "../nucleo/calcular";
import { validarConfig } from "../nucleo/validacao";
import { carregarManifold } from "./manifold";
import { gerarPeca } from "./pecas";
import { ehPedido, pecaPedida } from "./protocolo";
import type { RespostaErro, RespostaPeca } from "./protocolo";

const contexto = self as unknown as DedicatedWorkerGlobalScope;

function responderErro(id: number, mensagem: string): void {
  const resposta: RespostaErro = { tipo: "erro", id, mensagem };
  contexto.postMessage(resposta);
}

function textoDoErro(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro);
}

contexto.addEventListener("message", (evento: MessageEvent<unknown>) => {
  const pedido = evento.data;
  if (!ehPedido(pedido)) {
    responderErro(-1, "pedido inválido");
    return;
  }
  const validada = validarConfig(pedido.config);
  if (!validada.ok) {
    responderErro(pedido.id, validada.erros.map((e) => e.mensagem).join(" "));
    return;
  }
  const calculo = calcular(validada.config);
  if (!calculo.ok) {
    responderErro(pedido.id, calculo.erro.mensagem);
    return;
  }
  const g = calculo.g;
  const gabaritos = validada.config.gabaritos;
  const inicio = performance.now();
  carregarManifold(urlWasm)
    .then((m) => {
      const peca = gerarPeca(m, pedido.peca, g, pedido.segmento, gabaritos);
      const resposta: RespostaPeca = {
        tipo: "peca",
        id: pedido.id,
        ...pecaPedida(pedido.peca, pedido.segmento),
        posicoes: peca.posicoes,
        indices: peca.indices,
        volume: peca.volume,
        milissegundos: performance.now() - inicio,
      };
      // Os buffers são transferidos, não copiados.
      contexto.postMessage(resposta, [
        peca.posicoes.buffer,
        peca.indices.buffer,
      ]);
    })
    .catch((erro: unknown) => {
      responderErro(pedido.id, textoDoErro(erro));
    });
});
