import "./estilo.css";
import { criarCena } from "./cena/cena";
import type { Cena } from "./cena/cena";
import { corteDaEstacao, planoDoCorte, volumeDoCorte } from "./cena/corte";
import { T_DA_POSE, avancar, limitarT, poseEm } from "./cena/animacao";
import type { NomeDaPose } from "./cena/animacao";
import type { Caixa } from "./cena/enquadramento";
import { caixasDaMontagem, volumeDaMontagem } from "./cena/montagem";
import { baixar, nomeDeArquivo } from "./exportacao/baixar";
import { verificarMesa } from "./exportacao/mesa";
import type { VerificacaoDeMesa } from "./exportacao/mesa";
import { arquivosComLista, filamentoDasMedidas } from "./exportacao/lista";
import type { FilamentoDaLista } from "./exportacao/lista";
import { criarColetor } from "./exportacao/pacote";
import type { Coletor } from "./exportacao/pacote";
import { gravarZip } from "./exportacao/zip";
import { gravarStlBinario } from "./exportacao/stl";
import type { MalhaIndexada } from "./geometria/malha";
import { ehResposta, pecaPedida } from "./geometria/protocolo";
import type { PecaPedida, Pedido } from "./geometria/protocolo";
import { gabaritosDaConfiguracao } from "./geometria/gabaritos";
import { arquivoDaPedida, pecasDaConfiguracao, pedidaDaLista } from "./geometria/segmentos";
import {
  TEXTOS_DE_PROJETO,
  textoDaRecusaDoArquivo,
  textoDaRecusaDoLink,
  textoDoArquivoAberto,
  textoDoGuardadoInvalido,
  textoDoLinkParaCopiar,
} from "./interface/avisos-de-projeto";
import { criarAtalhosDePagina } from "./interface/atalhos-de-pagina";
import { criarControleDePose } from "./interface/controle-de-pose";
import { diagnosticar, lembreteDaPeca } from "./interface/diagnostico";
import {
  PECA_INICIAL,
  criarEscolhaDePeca,
  rotuloDaPedida,
  textoDeGerando,
} from "./interface/escolha-de-peca";
import type { Diagnostico } from "./interface/diagnostico";
import { criarFormulario } from "./interface/formulario";
import { guardar, lerGuardado } from "./interface/guarda";
import {
  textoDaFalhaDoPacote,
  textoDeForaDaMesa,
  textoDoProgressoDoPacote,
  textoDoTamanhoNaMesa,
} from "./interface/mensagens";
import { limitesDoProjeto } from "./interface/limites";
import { criarPainelDeResumo } from "./interface/painel-resumo";
import { criarListaDeProblemas } from "./interface/problemas";
import { resumoDe } from "./interface/resumo";
import { resumoDaMotorizacao } from "./interface/resumo-da-motorizacao";
import { dimensionarMotorizacao } from "./motorizacao/dimensionamento";
import { calcular } from "./nucleo/calcular";
import { registrarServiceWorker } from "./offline/registrar";
import type { Geometria } from "./nucleo/calcular";
import { CONFIG_PADRAO } from "./nucleo/config-padrao";
import type { Config } from "./nucleo/config";
import { lerFragmento, linkDoProjeto } from "./nucleo/link";
import {
  lerProjetoDeBytes,
  recusaPorTamanho,
  tamanhoAceito,
  textoDoProjeto,
} from "./nucleo/projeto";
import type { ResultadoValidacao } from "./nucleo/validacao";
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
estado.textContent = textoDeGerando(PECA_INICIAL);
const estadoDoProjeto = document.createElement("p");
estadoDoProjeto.id = "estado-projeto";
estadoDoProjeto.setAttribute("role", "status");

function criarBotao(id: string, texto: string, classe?: string): HTMLButtonElement {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.id = id;
  botao.textContent = texto;
  if (classe !== undefined) botao.className = classe;
  return botao;
}

const botaoAbrir = criarBotao("abrir-projeto", "Abrir projeto…", "secundario");
const botaoSalvar = criarBotao("salvar-projeto", "Salvar projeto", "secundario");
const botaoLink = criarBotao("copiar-link", "Copiar link", "secundario");
const botaoStl = criarBotao("baixar-stl", "Baixar STL");
botaoStl.disabled = true;
const botaoZip = criarBotao("baixar-zip", "Baixar tudo (zip)");
botaoZip.disabled = true;
// Seletor de arquivo do navegador, acionado pelo botão "Abrir projeto…".
const seletor = document.createElement("input");
seletor.type = "file";
seletor.id = "arquivo-projeto";
seletor.accept = ".json,application/json";
seletor.hidden = true;
seletor.tabIndex = -1;
seletor.setAttribute("aria-hidden", "true");
/** Configuração válida da tela, para pedir outra peça sem mexer no formulário. */
let configDaPeca: Config | undefined;
let gDaPeca: Geometria | undefined;
const escolhaDePeca = criarEscolhaDePeca(() => {
  if (configDaPeca !== undefined) pedirPeca(configDaPeca);
});
const acoes = document.createElement("div");
acoes.className = "acoes";
acoes.append(botaoAbrir, botaoSalvar, botaoLink, escolhaDePeca.elemento, botaoStl, botaoZip, seletor);
barra.append(titulo, estado, estadoDoProjeto, acoes);

const painel = document.createElement("aside");
painel.className = "painel";
painel.setAttribute("aria-label", "Configuração");
const visor = document.createElement("div");
visor.className = "visor";
const resumo = criarPainelDeResumo();
// Só aparecem em tela estreita, onde as três partes ficam empilhadas (D60).
barra.append(
  criarAtalhosDePagina(
    { visor, medidas: painel, resumo: resumo.elemento },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  ),
);
raiz.replaceChildren(barra, painel, visor, resumo.elemento);

function avisarErro(texto: string): void {
  estado.dataset["estado"] = "erro";
  estado.textContent = texto;
}

function avisar(texto: string): void {
  delete estado.dataset["estado"];
  estado.textContent = texto;
}

/** Linha de estado do projeto (abrir, salvar, guardar), separada da linha da peça. */
function avisarProjeto(texto: string, erro = false): void {
  if (erro) estadoDoProjeto.dataset["estado"] = "erro";
  else delete estadoDoProjeto.dataset["estado"];
  estadoDoProjeto.textContent = texto;
}

/** Sem WebGL não há 3D, mas formulário, resumo, projeto e STL seguem funcionando (D37). */
function criarCenaOuAvisar(): Cena | undefined {
  try {
    return criarCena(visor, controleDePose.elemento);
  } catch {
    const aviso = document.createElement("p");
    aviso.className = "sem-3d";
    aviso.setAttribute("role", "status");
    aviso.textContent =
      "Este navegador não abriu a vista 3D (WebGL indisponível). O resto funciona: medidas, resumo, projeto e download do STL.";
    visor.replaceChildren(aviso);
    return undefined;
  }
}

/** Pose das lâminas, de 0 (fechada) a 1 (recolhida). Vale para a sessão; não é guardada (D39). */
let tDaPose = T_DA_POSE.fechada;
/** Para onde a animação vai; indefinido quando está parada. */
let alvoDaPose: number | undefined;
let quadroDaPose = 0;
let instanteAnterior: number | undefined;
/** Montagem da configuração válida na tela; indefinida se há erro. */
let montagemAtual:
  | { g: Geometria; volume: Caixa; planoDoCorte: number; volumeDoCorte: Caixa }
  | undefined;

const menosMovimento = window.matchMedia("(prefers-reduced-motion: reduce)");

function pararAnimacao(): void {
  if (quadroDaPose !== 0) cancelAnimationFrame(quadroDaPose);
  quadroDaPose = 0;
  alvoDaPose = undefined;
  instanteAnterior = undefined;
}

/** Desenha a montagem atual e o corte dela na pose atual. Devolve se desenhou. */
function desenharMontagem(): boolean {
  if (montagemAtual === undefined) return false;
  try {
    const caixas = caixasDaMontagem(montagemAtual.g, poseEm(montagemAtual.g, tDaPose));
    cena?.mostrarMontagem(caixas, montagemAtual.volume);
    cena?.mostrarCorte(
      corteDaEstacao(montagemAtual.g, caixas),
      montagemAtual.planoDoCorte,
      montagemAtual.volumeDoCorte,
    );
    return true;
  } catch (erro) {
    pararAnimacao();
    cena?.esvaziar(
      `Não foi possível desenhar a montagem: ${erro instanceof Error ? erro.message : String(erro)}`,
    );
    return false;
  }
}

function porPose(t: number): void {
  tDaPose = limitarT(t);
  controleDePose.mostrar(tDaPose);
  desenharMontagem();
}

function passoDaAnimacao(agora: number): void {
  quadroDaPose = 0;
  if (alvoDaPose === undefined) return;
  const dt = instanteAnterior === undefined ? 0 : agora - instanteAnterior;
  instanteAnterior = agora;
  tDaPose = avancar(tDaPose, alvoDaPose, dt);
  controleDePose.mostrar(tDaPose);
  if (!desenharMontagem() || tDaPose === alvoDaPose) {
    pararAnimacao();
    return;
  }
  quadroDaPose = requestAnimationFrame(passoDaAnimacao);
}

const controleDePose = criarControleDePose(
  (pose: NomeDaPose) => {
    pararAnimacao();
    // Quem pediu menos movimento ao sistema vai direto à pose.
    if (menosMovimento.matches) {
      porPose(T_DA_POSE[pose]);
      return;
    }
    alvoDaPose = T_DA_POSE[pose];
    quadroDaPose = requestAnimationFrame(passoDaAnimacao);
  },
  (t: number) => {
    pararAnimacao();
    porPose(t);
  },
);

const cena = criarCenaOuAvisar();

let pecaAtual: { pedida: PecaPedida; malha: MalhaIndexada } | undefined;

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
      nomeDeArquivo(arquivoDaPedida(pecaAtual.pedida), "stl"),
      "model/stl",
    );
  } catch (erro) {
    avisarErro(erro instanceof Error ? erro.message : String(erro));
  }
});

const worker = new Worker(new URL("./geometria/worker.ts", import.meta.url), {
  type: "module",
});

/** Todo pedido ao worker leva um id novo, seja da peça mostrada ou do pacote. */
let ultimoId = 0;

function novoId(): number {
  ultimoId += 1;
  return ultimoId;
}

/** Id do pedido mais recente da peça mostrada; resposta de pedido anterior é descartada. */
let idDoPedido = 0;

/** Pacote com todas as peças em geração (D57); as respostas dele não são da peça mostrada. */
let pacote: Coletor | undefined;

/** Para o pacote em curso, se houver, e diz por quê. */
function cancelarPacote(motivo: string): void {
  if (pacote?.ativo() !== true) return;
  pacote.cancelar();
  pacote = undefined;
  botaoZip.disabled = false;
  avisarProjeto(motivo, true);
}

function enviarPedido(pedida: PecaPedida, config: Config): number {
  const id = novoId();
  const pedido: Pedido = { tipo: "peca", id, ...pedida, config: { ...config } };
  worker.postMessage(pedido);
  return id;
}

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
  if (pacote?.receber(resposta) === true) {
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
    cena?.mostrarPeca(malha);
  } catch (erro) {
    avisarErro(erro instanceof Error ? erro.message : String(erro));
    return;
  }
  const pedida = pecaPedida(resposta.peca, resposta.segmento);
  // Sem a configuração do pedido não há mesa para conferir: a peça fica sem STL.
  if (configDaPeca === undefined) {
    avisarErro("Falha interna: peça recebida sem a configuração do pedido");
    return;
  }
  let naMesa: VerificacaoDeMesa;
  try {
    naMesa = verificarMesa(malha.posicoes, configDaPeca.impressora.mesa);
  } catch (erro) {
    avisarErro(erro instanceof Error ? erro.message : String(erro));
    return;
  }
  if (!naMesa.cabe) {
    // O botão Baixar STL segue desligado (`invalidarPeca` no pedido): D56.
    avisarErro(
      textoDeForaDaMesa(rotuloDaPedida(pedida), naMesa.tamanho, configDaPeca.impressora.mesa),
    );
    return;
  }
  pecaAtual = { pedida, malha };
  botaoStl.disabled = false;
  // A resposta é do pedido mais recente, feito com `configDaPeca` e `gDaPeca`.
  const texto =
    configDaPeca !== undefined && gDaPeca !== undefined
      ? lembreteDaPeca(pedida.peca, configDaPeca, gDaPeca)
      : "";
  const lembrete = texto === "" ? "" : ` ${texto}`;
  avisar(
    `${rotuloDaPedida(pedida)}: ${textoDoTamanhoNaMesa(naMesa.tamanho)} na mesa, ` +
      `${(resposta.volume / 1000).toFixed(2).replace(".", ",")} cm³, ` +
      `${resposta.indices.length / 3} triângulos, ` +
      `${resposta.milissegundos.toFixed(0)} ms.${lembrete}`,
  );
});

worker.addEventListener("error", (evento) => {
  avisarErro(`Falha no worker de geometria: ${evento.message}`);
  // Sem resposta, o pacote ficaria esperando para sempre.
  cancelarPacote("Pacote cancelado: falha no worker de geometria.");
});

function pedirPeca(config: Config): void {
  invalidarPeca();
  const pedida = escolhaDePeca.valor();
  avisar(textoDeGerando(pedida));
  idDoPedido = enviarPedido(pedida, config);
}

botaoZip.addEventListener("click", () => {
  if (pacote?.ativo() === true) return;
  const config = configDaPeca;
  if (config === undefined) return;
  // Calcula de novo para ter os avisos da lista; a conta é a mesma da tela.
  const calculo = calcular(config);
  if (!calculo.ok) return;
  const g = calculo.g;
  const avisos = calculo.avisos.map((aviso) => aviso.codigo);
  // Gabarito recusado já está nos avisos e fica fora do pacote.
  const itens = [...pecasDaConfiguracao(g), ...gabaritosDaConfiguracao(g, config.gabaritos).pecas];
  const pedidas = itens.map(pedidaDaLista);
  const mesa = config.impressora.mesa;
  botaoZip.disabled = true;
  const coletor = criarColetor({
    pedidas,
    mesa,
    pedir: (pedida) => enviarPedido(pedida, config),
    progresso: (feitas, total, pedida) => {
      avisarProjeto(textoDoProgressoDoPacote(feitas, total, rotuloDaPedida(pedida)));
    },
    pronto: (arquivos, medidas) => {
      pacote = undefined;
      botaoZip.disabled = false;
      try {
        const completos = arquivosComLista(g, avisos, itens, arquivos, medidas);
        const filamento = filamentoDasMedidas(g, itens, medidas);
        baixar(gravarZip(completos, new Date()), nomeDeArquivo(config.nome, "zip"), "application/zip");
        // O pacote é cancelado quando a configuração muda; ainda assim, só vale para a da tela.
        if (configDaPeca === config) mostrarResumo(g, config, filamento);
        avisarProjeto(`Pacote gravado: ${arquivos.length} arquivos STL e a lista de peças em um zip.`);
      } catch (erro) {
        avisarProjeto(erro instanceof Error ? erro.message : String(erro), true);
      }
    },
    falhou: (falha) => {
      pacote = undefined;
      botaoZip.disabled = false;
      avisarProjeto(textoDaFalhaDoPacote(falha, mesa), true);
    },
  });
  pacote = coletor;
  try {
    coletor.iniciar();
  } catch (erro) {
    pacote = undefined;
    botaoZip.disabled = false;
    avisarProjeto(erro instanceof Error ? erro.message : String(erro), true);
  }
});

/**
 * Resumo de uma configuração calculada. `filamento` só vem do pacote zip
 * gerado para esta mesma configuração; sem ele o custo de filamento fica a calcular.
 */
function mostrarResumo(g: Geometria, config: Config, filamento?: FilamentoDaLista): void {
  resumo.mostrar({
    limites: limitesDoProjeto(g),
    grupos: [
      ...resumoDe(g, filamento),
      // Opcional e por último: não entra nos erros nem nos avisos (D64).
      resumoDaMotorizacao(dimensionarMotorizacao(g, config.motor), config.motor),
    ],
  });
}

/** Valida e calcula na página, mostra erros e avisos e, se der, pede a peça. */
function aplicar(entrada: Record<string, unknown>): Diagnostico {
  const diagnostico = diagnosticar(entrada);
  // O pacote em curso é da configuração anterior: não sai zip do que a tela já não mostra.
  cancelarPacote("Pacote cancelado: a configuração mudou.");
  botaoZip.disabled = diagnostico.config === undefined || diagnostico.g === undefined;
  formulario.mostrar(diagnostico);
  problemas.mostrar(diagnostico.problemas);
  // Sem filamento: medidas de pacote anterior não valem para o que a tela mostra agora.
  if (diagnostico.g === undefined || diagnostico.config === undefined) resumo.mostrar(undefined);
  else mostrarResumo(diagnostico.g, diagnostico.config);
  if (diagnostico.config === undefined || diagnostico.g === undefined) {
    // Pedido em curso deixa de interessar: a configuração na tela não é mais a dele.
    idDoPedido = novoId();
    invalidarPeca();
    configDaPeca = undefined;
    gDaPeca = undefined;
    pararAnimacao();
    montagemAtual = undefined;
    // Montagem ou peça de outra configuração ao lado do formulário induz a erro (D38).
    cena?.esvaziar("Corrija os erros da lista para ver a persiana em 3D.");
    avisarErro(
      diagnostico.config === undefined
        ? "Há campos com erro: veja a lista de erros."
        : "As medidas não fecham: veja a lista de erros.",
    );
    return diagnostico;
  }
  // A pose escolhida continua valendo na configuração nova (D39).
  try {
    montagemAtual = {
      g: diagnostico.g,
      volume: volumeDaMontagem(diagnostico.g),
      planoDoCorte: planoDoCorte(diagnostico.g),
      volumeDoCorte: volumeDoCorte(diagnostico.g),
    };
  } catch (erro) {
    pararAnimacao();
    montagemAtual = undefined;
    cena?.esvaziar(
      `Não foi possível desenhar a montagem: ${erro instanceof Error ? erro.message : String(erro)}`,
    );
  }
  desenharMontagem();
  configDaPeca = diagnostico.config;
  gDaPeca = diagnostico.g;
  // As travessas e a emenda dependem da configuração: a lista acompanha.
  escolhaDePeca.oferecer(
    [
      ...pecasDaConfiguracao(diagnostico.g),
      ...gabaritosDaConfiguracao(diagnostico.g, diagnostico.config.gabaritos).pecas,
    ].map(pedidaDaLista),
  );
  pedirPeca(diagnostico.config);
  return diagnostico;
}

/** O próprio acesso a `localStorage` pode lançar; `guarda.ts` trata. */
const armazem = (): Storage => window.localStorage;

let guardaFalhou = false;

/**
 * Guarda no navegador a configuração válida. Se não der, avisa (uma vez por
 * sequência de falhas) depois de `texto`, que é o que havia a dizer.
 */
function guardarProjeto(config: Config, texto?: string): void {
  if (guardar(armazem, config)) {
    // Voltou a guardar: o aviso de falha deixa de valer.
    if (guardaFalhou || texto !== undefined) avisarProjeto(texto ?? "");
    guardaFalhou = false;
    return;
  }
  if (!guardaFalhou || texto !== undefined) {
    avisarProjeto(
      texto === undefined ? TEXTOS_DE_PROJETO.semGuarda : `${texto} ${TEXTOS_DE_PROJETO.semGuarda}`,
      true,
    );
  }
  guardaFalhou = true;
}

// O que está guardado é lido como arquivo de fora: validado por inteiro (D36).
const guardado = lerGuardado(armazem);
// Link de projeto no endereço: também entrada de fora, e tem a vez sobre o guardado (D62).
const doLink = lerFragmento(window.location.hash);
const inicial =
  doLink.estado === "ok"
    ? doLink.config
    : guardado.estado === "ok"
      ? guardado.config
      : CONFIG_PADRAO;

/**
 * Tira o link do endereço depois de aberto: recarregar a página não deve
 * trazer as medidas do link por cima das que o usuário editou.
 */
function tirarFragmento(): void {
  try {
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}`,
    );
  } catch {
    // Sem acesso ao histórico o link fica no endereço; a página segue igual.
  }
}

const formulario = criarFormulario(inicial, (entrada) => {
  const diagnostico = aplicar(entrada);
  // Só mudança feita pelo usuário grava; campo em erro mantém a última válida.
  if (diagnostico.config !== undefined) guardarProjeto(diagnostico.config);
});
const problemas = criarListaDeProblemas((campo) => {
  formulario.focar(campo);
});
painel.append(problemas.elemento, formulario.elemento);

botaoSalvar.addEventListener("click", () => {
  // Lê o formulário na hora, sem esperar a pausa da digitação.
  const { config } = diagnosticar(formulario.entrada());
  if (config === undefined) {
    avisarProjeto(TEXTOS_DE_PROJETO.comErro, true);
    return;
  }
  try {
    baixar(
      new TextEncoder().encode(textoDoProjeto(config)),
      nomeDeArquivo(config.nome, "json"),
      "application/json",
    );
    avisarProjeto(TEXTOS_DE_PROJETO.salvo);
  } catch (erro) {
    avisarProjeto(erro instanceof Error ? erro.message : String(erro), true);
  }
});

botaoAbrir.addEventListener("click", () => {
  seletor.click();
});

botaoLink.addEventListener("click", () => {
  const { config } = diagnosticar(formulario.entrada());
  if (config === undefined) {
    avisarProjeto(TEXTOS_DE_PROJETO.comErroNoLink, true);
    return;
  }
  let link: string;
  try {
    link = linkDoProjeto(window.location.href, config);
  } catch (erro) {
    avisarProjeto(erro instanceof Error ? erro.message : String(erro), true);
    return;
  }
  // Fora de contexto seguro o navegador não tem área de transferência.
  const area = "clipboard" in navigator ? (navigator.clipboard as Clipboard | undefined) : undefined;
  if (area === undefined) {
    avisarProjeto(textoDoLinkParaCopiar(link));
    return;
  }
  area.writeText(link).then(
    () => {
      avisarProjeto(TEXTOS_DE_PROJETO.linkCopiado);
    },
    () => {
      avisarProjeto(textoDoLinkParaCopiar(link));
    },
  );
});

// Link colado no endereço com a página já aberta: mesmo caminho da abertura.
window.addEventListener("hashchange", () => {
  const lido = lerFragmento(window.location.hash);
  if (lido.estado === "ausente") return;
  if (lido.estado === "invalido") {
    avisarProjeto(textoDaRecusaDoLink(lido), true);
    return;
  }
  // Não grava no navegador: só mudança feita pelo usuário grava (D62).
  formulario.preencher(lido.config);
  aplicar(formulario.entrada());
  tirarFragmento();
  avisarProjeto(TEXTOS_DE_PROJETO.linkAberto);
});

/** Lê o arquivo escolhido como entrada não confiável; o tamanho é conferido antes de ler. */
async function lerArquivo(arquivo: File): Promise<ResultadoValidacao> {
  if (!tamanhoAceito(arquivo.size)) return recusaPorTamanho();
  return lerProjetoDeBytes(new Uint8Array(await arquivo.arrayBuffer()));
}

/** Arquivo escolhido mais recente; leitura de escolha anterior é descartada. */
let idDaAbertura = 0;

seletor.addEventListener("change", () => {
  const arquivo = seletor.files?.[0];
  // Limpa a escolha: o mesmo arquivo pode ser aberto de novo depois de corrigido.
  seletor.value = "";
  if (arquivo === undefined) return;
  idDaAbertura += 1;
  const id = idDaAbertura;
  lerArquivo(arquivo).then(
    (lido) => {
      if (id !== idDaAbertura) return;
      if (!lido.ok) {
        avisarProjeto(textoDaRecusaDoArquivo(lido.erros), true);
        return;
      }
      formulario.preencher(lido.config);
      aplicar(formulario.entrada());
      guardarProjeto(lido.config, textoDoArquivoAberto(lido.ignorados));
    },
    () => {
      if (id !== idDaAbertura) return;
      avisarProjeto(TEXTOS_DE_PROJETO.arquivoIlegivel, true);
    },
  );
});

if (doLink.estado === "ok") {
  tirarFragmento();
  avisarProjeto(TEXTOS_DE_PROJETO.linkAberto);
} else if (doLink.estado === "invalido") {
  const recusa = textoDaRecusaDoLink(doLink);
  avisarProjeto(
    guardado.estado === "ok" ? `${recusa} ${TEXTOS_DE_PROJETO.reaberto}` : recusa,
    true,
  );
} else if (guardado.estado === "ok") {
  avisarProjeto(TEXTOS_DE_PROJETO.reaberto);
} else if (guardado.estado === "invalido") {
  avisarProjeto(textoDoGuardadoInvalido(guardado.erros), true);
}

aplicar(formulario.entrada());

// Offline (D61): depois de a página carregar, para não disputar a rede com ela.
window.addEventListener("load", () => {
  void registrarServiceWorker(
    import.meta.env.PROD,
    "serviceWorker" in navigator ? navigator.serviceWorker : undefined,
  );
});
