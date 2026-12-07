import "./estilo.css";
import { criarCena } from "./cena/cena";
import { baixar, nomeDeArquivo } from "./exportacao/baixar";
import { gravarStlBinario } from "./exportacao/stl";
import type { MalhaIndexada } from "./geometria/malha";
import { ehResposta } from "./geometria/protocolo";
import type { NomePeca, Pedido } from "./geometria/protocolo";
import { diagnosticar } from "./interface/diagnostico";
import { criarFormulario } from "./interface/formulario";
import { montarEntrada, textosDaConfig } from "./interface/modelo-formulario";
import { criarPainelDeResumo } from "./interface/painel-resumo";
import { criarListaDeProblemas } from "./interface/problemas";
import { resumoDe } from "./interface/resumo";
import { CONFIG_PADRAO } from "./nucleo/config-padrao";
import type { Config } from "./nucleo/config";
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

const painel = document.createElement("aside");
painel.className = "painel";
painel.setAttribute("aria-label", "Configuração");
const visor = document.createElement("div");
visor.className = "visor";
const resumo = criarPainelDeResumo();
raiz.replaceChildren(barra, painel, visor, resumo.elemento);

function avisarErro(texto: string): void {
  estado.dataset["estado"] = "erro";
  estado.textContent = texto;
}

function avisar(texto: string): void {
  delete estado.dataset["estado"];
  estado.textContent = texto;
}

const cena = criarCena(visor);

let pecaAtual: { nome: NomePeca; malha: MalhaIndexada } | undefined;

/** A peça mostrada deixa de valer até chegar a resposta do pedido em curso. */
function invalidarPeca(): void {
  pecaAtual = undefined;
  botaoStl.disabled = true;
}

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

/** Identificador do pedido mais recente; resposta de pedido anterior é descartada. */
let idDoPedido = 0;

/** O worker responde com este id quando nem conseguiu ler o pedido. */
const ID_DE_PEDIDO_ILEGIVEL = -1;

worker.addEventListener("message", (evento: MessageEvent<unknown>) => {
  const resposta = evento.data;
  if (!ehResposta(resposta)) {
    avisarErro("Resposta inválida do worker de geometria");
    return;
  }
  if (resposta.tipo === "erro" && resposta.id === ID_DE_PEDIDO_ILEGIVEL) {
    avisarErro(`Falha interna ao pedir a peça: ${resposta.mensagem}`);
    return;
  }
  if (resposta.id !== idDoPedido) {
    return;
  }
  if (resposta.tipo === "erro") {
    avisarErro(`Não foi possível gerar a peça: ${resposta.mensagem}`);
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
  avisar(
    `${resposta.peca}: ${(resposta.volume / 1000).toFixed(2).replace(".", ",")} cm³, ` +
      `${resposta.indices.length / 3} triângulos, ` +
      `${resposta.milissegundos.toFixed(0)} ms`,
  );
});

worker.addEventListener("error", (evento) => {
  avisarErro(`Falha no worker de geometria: ${evento.message}`);
});

function pedirPeca(config: Config): void {
  idDoPedido += 1;
  invalidarPeca();
  avisar("Gerando ponteira…");
  const pedido: Pedido = {
    tipo: "peca",
    id: idDoPedido,
    peca: "ponteira",
    config: { ...config },
  };
  worker.postMessage(pedido);
}

/** Valida e calcula na página, mostra erros e avisos e, se der, pede a peça. */
function aplicar(entrada: Record<string, unknown>): void {
  const diagnostico = diagnosticar(entrada);
  formulario.mostrar(diagnostico);
  problemas.mostrar(diagnostico.problemas);
  resumo.mostrar(diagnostico.g === undefined ? undefined : resumoDe(diagnostico.g));
  if (diagnostico.config === undefined || diagnostico.g === undefined) {
    // Pedido em curso deixa de interessar: a configuração na tela não é mais a dele.
    idDoPedido += 1;
    invalidarPeca();
    avisarErro(
      diagnostico.config === undefined
        ? "Há campos com erro: veja a lista de erros."
        : "As medidas não fecham: veja a lista de erros.",
    );
    return;
  }
  pedirPeca(diagnostico.config);
}

const formulario = criarFormulario(CONFIG_PADRAO, aplicar);
const problemas = criarListaDeProblemas((campo) => {
  formulario.focar(campo);
});
painel.append(problemas.elemento, formulario.elemento);

aplicar(montarEntrada(CONFIG_PADRAO.nome, textosDaConfig(CONFIG_PADRAO)));
