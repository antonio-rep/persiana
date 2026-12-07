import "./estilo.css";
import { criarCena } from "./cena/cena";
import { baixar, nomeDeArquivo } from "./exportacao/baixar";
import { gravarStlBinario } from "./exportacao/stl";
import type { MalhaIndexada } from "./geometria/malha";
import { ehResposta } from "./geometria/protocolo";
import type { NomePeca, Pedido } from "./geometria/protocolo";
import { CONFIG_PADRAO } from "./nucleo/config-padrao";
import { VERSAO_ESQUEMA } from "./nucleo/versao";

const raiz = document.querySelector<HTMLElement>("#app");
if (raiz === null) {
  throw new Error("elemento #app ausente em index.html");
}

const barra = document.createElement("header");
barra.className = "barra";
const titulo = document.createElement("h1");
titulo.textContent = `Persiana 3D — esquema ${VERSAO_ESQUEMA}`;
const estado = document.createElement("p");
estado.id = "estado-geometria";
estado.setAttribute("role", "status");
estado.textContent = "Gerando ponteira…";
const botaoStl = document.createElement("button");
botaoStl.type = "button";
botaoStl.id = "baixar-stl";
botaoStl.textContent = "Baixar STL";
botaoStl.disabled = true;
barra.append(titulo, estado, botaoStl);

const visor = document.createElement("div");
visor.className = "visor";
raiz.replaceChildren(barra, visor);

function avisarErro(texto: string): void {
  estado.dataset["estado"] = "erro";
  estado.textContent = texto;
}

const cena = criarCena(visor);

let pecaAtual: { nome: NomePeca; malha: MalhaIndexada } | undefined;

botaoStl.addEventListener("click", () => {
  if (pecaAtual === undefined) return;
  try {
    baixar(
      gravarStlBinario(pecaAtual.malha),
      nomeDeArquivo(pecaAtual.nome, "stl"),
      "model/stl",
    );
  } catch (erro) {
    avisarErro(erro instanceof Error ? erro.message : String(erro));
  }
});

const worker = new Worker(new URL("./geometria/worker.ts", import.meta.url), {
  type: "module",
});

const ID_PEDIDO = 1;

worker.addEventListener("message", (evento: MessageEvent<unknown>) => {
  const resposta = evento.data;
  if (!ehResposta(resposta)) {
    avisarErro("Resposta inválida do worker de geometria");
    return;
  }
  if (resposta.tipo === "erro") {
    avisarErro(`Erro ao gerar a peça: ${resposta.mensagem}`);
    return;
  }
  if (resposta.id !== ID_PEDIDO) {
    return;
  }
  const malha: MalhaIndexada = {
    posicoes: resposta.posicoes,
    indices: resposta.indices,
  };
  try {
    cena.mostrar(malha);
  } catch (erro) {
    avisarErro(erro instanceof Error ? erro.message : String(erro));
    return;
  }
  pecaAtual = { nome: resposta.peca, malha };
  botaoStl.disabled = false;
  estado.textContent =
    `${resposta.peca}: ${(resposta.volume / 1000).toFixed(2)} cm³, ` +
    `${resposta.indices.length / 3} triângulos, ` +
    `${resposta.milissegundos.toFixed(0)} ms`;
});

worker.addEventListener("error", (evento) => {
  avisarErro(`Falha no worker de geometria: ${evento.message}`);
});

const pedido: Pedido = {
  tipo: "peca",
  id: ID_PEDIDO,
  peca: "ponteira",
  config: { ...CONFIG_PADRAO },
};
worker.postMessage(pedido);
