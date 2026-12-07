/**
 * Diagnóstico do que está digitado no formulário: valida, calcula e devolve o
 * que a interface mostra (texto por campo, lista de problemas, campos
 * envolvidos). Sem DOM. Ver D33.
 */
import {
  BROCA_PILOTO,
  FURO_DAS_ABAS,
  FURO_DO_FUNDO,
  gabaritosDaConfiguracao,
  medidasDaGuiaDasAbas,
} from "../geometria/gabaritos";
import type { CamposDaGuiaDasAbas, CamposDosGabaritos } from "../geometria/gabaritos";
import type { NomeGabarito, NomePeca } from "../geometria/protocolo";
import { rasgosDoPassador } from "../geometria/rasgos";
import { segmentoSemOrelha } from "../geometria/segmentos";
import { calcular } from "../nucleo/calcular";
import type { Geometria } from "../nucleo/calcular";
import type { CodigoAviso, CodigoErroCalculo } from "../nucleo/calculo/erros";
import type { Config } from "../nucleo/config";
import { validarConfig } from "../nucleo/validacao";
import type { ErroDeConfig } from "../nucleo/validacao";
import { textoDoAviso, textoDoErroDeCalculo } from "./mensagens";
import { escreverNumero, secoesDoFormulario } from "./modelo-formulario";
import type { CampoDoFormulario } from "./modelo-formulario";

/** Campos (`secao.chave`) que o usuário pode mexer para sair de cada erro de cálculo. */
export const CAMPOS_DO_ERRO: Readonly<Record<CodigoErroCalculo, readonly string[]>> = {
  lmax_maior_que_mesa: ["impressora.comprimento_max_peca", "impressora.mesa"],
  casca_do_forro_grossa: ["lamina.casca_mm", "lamina.espessura"],
  pino_grosso_para_ponteira: ["ponteira.pino_diametro", "lamina.espessura", "ponteira.parede"],
  pino_justo_no_perfil: ["ponteira.pino_diametro", "guia.perfil_largura", "guia.perfil_parede"],
  pino_curto_para_dilatacao: ["ponteira.pino_comprimento", "lamina.variacao_temperatura_c"],
  pino_encosta_no_fundo: ["guia.perfil_altura", "ponteira.pino_comprimento"],
  afastamento_pequeno: ["fixacao.afastamento_nominal"],
  porca_alta_para_suporte: ["fixacao.porca_altura", "guia.suporte_fundo"],
  perfil_raso_para_lingua: ["guia.perfil_altura", "guia.perfil_parede"],
  travessa_baixa_para_tambor: ["travessa.altura"],
  cordoes_se_cruzam: ["travessa.altura", "cordoes.elevacao_diametro"],
  lamina_estreita_para_travessa: ["lamina.largura", "travessa.parede"],
  vao_estreito: ["vao.largura"],
  lamina_maior_que_regua: ["lamina.regua_comprimento", "vao.largura"],
  estacoes_proximas: ["vao.cabos", "vao.largura"],
  vao_estreito_para_estacoes_das_pontas: ["vao.largura"],
  sobreposicao_grande: ["lamina.sobreposicao_min", "lamina.largura"],
  vao_baixo: ["vao.altura"],
  vao_baixo_para_suportes: ["vao.altura"],
  barra_curta_para_guia: ["guia.barra_comprimento", "vao.altura"],
  travessa_sem_divisao: ["impressora.comprimento_max_peca", "vao.cabos"],
  regua_menor_que_lamina: ["lamina.regua_largura", "lamina.largura"],
};

/** Campos ligados a cada aviso. Vazio quando o aviso não se resolve em um campo. */
export const CAMPOS_DO_AVISO: Readonly<Record<CodigoAviso, readonly string[]>> = {
  pino_folgado_no_perfil: ["ponteira.pino_diametro"],
  flecha_por_vento: ["vao.cabos"],
  flecha_por_peso: ["vao.cabos"],
  fresta_pequena: ["lamina.sobreposicao_min"],
  cabo_cede_com_vento: ["cabo.tensao_n", "vento.pressao_pa"],
  puxada_pesada: [],
  mais_fundo_que_o_vao: ["vao.profundidade"],
};

/**
 * Recusa que no gerar.py nasce em `passador()`, depois do cálculo, e derruba a
 * geração inteira: a placa dos rasgos do cordão de elevação e do cabo não cabe
 * na largura da lâmina (D45).
 */
export const TEXTO_DOS_RASGOS_SEM_ESPACO =
  "Lâmina estreita demais para os rasgos do cordão de elevação e do cabo guia no passador: " +
  "aumente a largura da lâmina, ou reduza o ângulo de fechamento, a espessura da lâmina, " +
  "o cordão de elevação ou o cabo.";
export const CAMPOS_DOS_RASGOS_SEM_ESPACO: readonly string[] = [
  "lamina.largura",
  "lamina.angulo_fechada_graus",
  "lamina.espessura",
  "cordoes.elevacao_diametro",
  "cabo.diametro",
];

/**
 * Recusa que no gerar.py nasce em `posicao_orelha()`, ao construir a travessa:
 * um segmento sem lugar para a orelha de fixação na verga (D48). Não foi
 * atingida em varredura, mas se acontecer o usuário precisa saber.
 */
export const CAMPOS_DA_ORELHA_SEM_ESPACO: readonly string[] = [
  "impressora.comprimento_max_peca",
  "vao.cabos",
];

export function textoDaOrelhaSemEspaco(arquivo: string): string {
  return (
    `O segmento ${arquivo} da travessa ficou sem espaço para a orelha de fixação na verga: ` +
    "mude o comprimento máximo de peça da impressora ou o número de cabos guia."
  );
}

/**
 * Recusas que o gerar.py só dá ao construir as peças, depois do cálculo.
 * Devolve a primeira, na ordem em que o `construir(g)` chegaria a ela
 * (passador antes da travessa), ou `undefined` se todas as peças saem.
 */
export function recusaDePeca(g: Geometria): { texto: string; campos: readonly string[] } | undefined {
  if (!rasgosDoPassador(g).ok) {
    return { texto: TEXTO_DOS_RASGOS_SEM_ESPACO, campos: CAMPOS_DOS_RASGOS_SEM_ESPACO };
  }
  const semOrelha = segmentoSemOrelha(g);
  if (semOrelha !== undefined) {
    return { texto: textoDaOrelhaSemEspaco(semOrelha.arquivo), campos: CAMPOS_DA_ORELHA_SEM_ESPACO };
  }
  return undefined;
}

/** Campos que decidem se o gabarito de corte do forro sai (D50). */
export const CAMPOS_DO_GABARITO_DE_CORTE: readonly string[] = [
  "gabaritos.apara_forro",
  "lamina.largura",
  "lamina.espessura",
  "impressora.comprimento_max_peca",
];

/** Campos que decidem se o gabarito de passo dos cordões sai (D51). */
export const CAMPOS_DO_GABARITO_DE_PASSO: readonly string[] = [
  "impressora.comprimento_max_peca",
  "lamina.espessura",
  "ponteira.parede",
  "folgas.encaixe",
];

/** Campos que decidem se o batente de ponta da tira sai (D52). */
export const CAMPOS_DO_BATENTE: readonly string[] = [
  "lamina.largura",
  "impressora.comprimento_max_peca",
];

/** Campos que decidem se o berço do passador sai (D52). */
export const CAMPOS_DO_BERCO: readonly string[] = [
  "lamina.largura",
  "passador.orelha",
  "impressora.comprimento_max_peca",
];

/** Campos que decidem se a guia do furo do fundo do perfil U sai (D53). */
export const CAMPOS_DA_GUIA_DO_FUNDO: readonly string[] = [
  "guia.perfil_largura",
  "impressora.comprimento_max_peca",
];

/** Campos que decidem se a guia do furo das abas do perfil U sai (D53). */
export const CAMPOS_DA_GUIA_DAS_ABAS: readonly string[] = [
  "guia.perfil_altura",
  "guia.perfil_parede",
  "guia.perfil_largura",
  "travessa.altura",
  "impressora.comprimento_max_peca",
];

/** Campos que decidem se o calço da folga de dilatação sai (D55). */
export const CAMPOS_DO_CALCO: readonly string[] = [
  "guia.perfil_largura",
  "ponteira.pino_diametro",
  "impressora.comprimento_max_peca",
];

interface GabaritoNoTexto {
  /** Nome no meio da frase, sem artigo. */
  readonly nome: string;
  /** Gênero do nome, para o artigo e a concordância. */
  readonly feminino: boolean;
  readonly campos: readonly string[];
}

const GABARITO_NO_TEXTO: Readonly<Record<NomeGabarito, GabaritoNoTexto>> = {
  gabarito_corte: { nome: "gabarito de corte do forro", feminino: false, campos: CAMPOS_DO_GABARITO_DE_CORTE },
  gabarito_passo: { nome: "gabarito de passo dos cordões", feminino: false, campos: CAMPOS_DO_GABARITO_DE_PASSO },
  gabarito_batente: { nome: "batente de ponta da tira", feminino: false, campos: CAMPOS_DO_BATENTE },
  gabarito_berco: { nome: "berço do passador", feminino: false, campos: CAMPOS_DO_BERCO },
  guia_furo_fundo: {
    nome: "guia de furação do fundo do perfil U",
    feminino: true,
    campos: CAMPOS_DA_GUIA_DO_FUNDO,
  },
  guia_furo_aba: {
    nome: "guia de furação das abas do perfil U",
    feminino: true,
    campos: CAMPOS_DA_GUIA_DAS_ABAS,
  },
  calco_dilatacao: { nome: "calço da folga de dilatação", feminino: false, campos: CAMPOS_DO_CALCO },
};

export function textoDoGabaritoRecusado(gabarito: NomeGabarito, motivo: string): string {
  const { nome, feminino } = GABARITO_NO_TEXTO[gabarito];
  return `${feminino ? "A" : "O"} ${nome} não será ${feminino ? "gerada" : "gerado"}: ${motivo}.`;
}

/**
 * Lembrete mostrado com o gabarito de passo: quantos imprimir, onde encaixar
 * e a medida de conferência que segura o erro acumulado (D51).
 */
export function textoDoPente(g: Pick<Geometria, "n" | "passo">): string {
  const total = (g.n * g.passo).toFixed(0);
  return (
    "Imprima 2, um para cada borda da lâmina. Encaixe no anel do passador ao lado da fenda do " +
    "cordão, sem cobri-la; a cada reposição, o primeiro assento vai na última lâmina já colada. " +
    `Confira com trena: da primeira à última lâmina são ${total} mm ` +
    `(${g.n} passos de ${escreverNumero(Number(g.passo.toFixed(1)))} mm).`
  );
}

/** Milímetros com uma casa, sem zero à direita, com vírgula. */
function mm(valor: number): string {
  return escreverNumero(Number(valor.toFixed(1)));
}

/**
 * Lembrete mostrado com o batente de ponta: quantos imprimir e a que distância
 * um do outro (D52).
 */
export function textoDoBatente(g: Pick<Geometria, "Lf">): string {
  return (
    "Imprima 2 e parafuse numa tábua reta, um em cada ponta da tira. A face onde a ponta encosta, " +
    "no da esquerda, é a origem das posições dos berços. O outro fica com a face a " +
    `${mm(g.Lf)} mm da primeira: a tira cortada certa entra justa entre os dois.`
  );
}

/**
 * Posição de cada passador na tira: da ponta esquerda até a fenda dos cordões,
 * a mesma conta da lista de corte do gerar.py.
 */
export function posicoesDosPassadores(g: Pick<Geometria, "est" | "xe" | "pf">): number[] {
  return g.est.map(([x]) => x - g.xe - g.pf - 0.5);
}

/**
 * Lembrete mostrado com o berço: quantos imprimir, a posição de cada um na
 * tábua e o sentido do passador (D52).
 */
export function textoDoBerco(g: Pick<Geometria, "est" | "xe" | "pf">): string {
  const posicoes = posicoesDosPassadores(g);
  return (
    `Imprima ${posicoes.length}, um por estação. Parafuse na tábua com a fenda do topo a ` +
    `${posicoes.map(mm).join(", ")} mm da face do batente da esquerda. Encaixe as orelhas do ` +
    "passador nos bolsos com as placas dos rasgos para o lado oposto a esse batente, cole e " +
    "tire a tira para cima."
  );
}

/**
 * Onde furar o fundo do perfil U: centro de cada suporte, a partir da ponta de
 * baixo da guia (o furo do suporte fica no meio do comprimento dele).
 */
export function furosDoFundoDoPerfil(g: Pick<Geometria, "sup_z" | "sup_comp">): number[] {
  return g.sup_z.map((z) => z + g.sup_comp / 2);
}

/** Lembrete mostrado com a guia do furo do fundo do perfil U (D53). */
export function textoDaGuiaDoFundo(g: Pick<Geometria, "sup_z" | "sup_comp">): string {
  const furos = furosDoFundoDoPerfil(g);
  return (
    `Em cada guia, risque as costas do perfil a ${furos.map(mm).join(", ")} mm da ponta de baixo ` +
    `(${furos.length} suportes). Encaixe a peça pelas costas do perfil, alinhe as fendas laterais ` +
    `com o risco e fure com broca de ${escreverNumero(BROCA_PILOTO)} mm pelo furo-guia. Tire a peça ` +
    `e alargue o furo para ${escreverNumero(FURO_DO_FUNDO)} mm.`
  );
}

/** Lembrete mostrado com a guia do furo das abas do perfil U (D53). */
export function textoDaGuiaDasAbas(g: CamposDaGuiaDasAbas): string {
  const r = medidasDaGuiaDasAbas(g);
  const cotas = r.ok
    ? ` O furo fica a ${mm(r.medidas.daPonta)} mm da ponta e a ${mm(r.medidas.daBorda)} mm da borda da aba.`
    : "";
  return (
    "Encaixe a peça na ponta de cima de cada guia, pelas costas do perfil, com a tampa encostada " +
    `na ponta, e fure as duas abas de uma vez com broca de ${escreverNumero(BROCA_PILOTO)} mm pelo ` +
    `furo-guia. Tire a peça e alargue os furos para ${escreverNumero(FURO_DAS_ABAS)} mm: é por onde ` +
    `passa o parafuso da língua da travessa.${cotas}`
  );
}

/** Lembrete mostrado com o calço da folga de dilatação (D55). */
export function textoDoCalco(g: Pick<Geometria, "folga_p">): string {
  return (
    `Imprima 2 deitados e confira a espessura com paquímetro: ${mm(g.folga_p)} mm. Em dia de ` +
    "temperatura amena, com a lâmina aberta, enfie um em cada ponta da mesma lâmina, entre a " +
    "ponteira e a boca do perfil U, com o pino na fenda. Ajuste os parafusos de pressão das guias " +
    "até os dois entrarem justos, sem prender, e tire os calços."
  );
}

/** Lembrete de uso da peça mostrada; vazio para as peças que não têm. */
export function lembreteDaPeca(
  peca: NomePeca,
  config: Config,
  g: Pick<Geometria, "n" | "passo" | "Lf" | "est" | "xe" | "pf" | "sup_z" | "sup_comp" | "folga_p"> &
    CamposDaGuiaDasAbas,
): string {
  switch (peca) {
    case "gabarito_corte":
      return textoDasNervuras(config.gabaritos.apara_forro, config.lamina.largura);
    case "gabarito_passo":
      return textoDoPente(g);
    case "gabarito_batente":
      return textoDoBatente(g);
    case "gabarito_berco":
      return textoDoBerco(g);
    case "guia_furo_fundo":
      return textoDaGuiaDoFundo(g);
    case "guia_furo_aba":
      return textoDaGuiaDasAbas(g);
    case "calco_dilatacao":
      return textoDoCalco(g);
    default:
      return "";
  }
}

/**
 * Lembrete mostrado com o gabarito de corte: a aplicação não sabe onde ficam
 * as nervuras do forro (D50).
 */
export function textoDasNervuras(apara: number, largura: number): string {
  return (
    `Antes de imprimir, confira no forro se os cortes a ${escreverNumero(apara)} mm e a ` +
    `${escreverNumero(largura)} mm da borda caem entre nervuras; se um cair sobre nervura, ` +
    "mude a apara ou a largura da tira."
  );
}

/**
 * Gabarito que não dá para fazer é aviso: o resto do projeto continua. Nas
 * configurações varridas o cálculo para antes (lâmina estreita, peça máxima
 * pequena), então este aviso é defesa; ver D50.
 */
export function avisosDosGabaritos(
  g: CamposDosGabaritos,
  gabaritos: Config["gabaritos"],
): Problema[] {
  return gabaritosDaConfiguracao(g, gabaritos).recusados.map((recusado) => ({
    tipo: "aviso",
    texto: textoDoGabaritoRecusado(recusado.arquivo, recusado.motivo),
    campos: GABARITO_NO_TEXTO[recusado.arquivo].campos,
  }));
}

/** Nome do campo de texto `nome` nos mapas deste módulo. */
export const CAMPO_NOME = "nome";

export interface Problema {
  readonly tipo: "erro" | "aviso";
  readonly texto: string;
  /** Campos envolvidos (`secao.chave` ou `nome`), para levar o usuário até eles. */
  readonly campos: readonly string[];
}

export interface Diagnostico {
  /** Erros primeiro, depois avisos, na ordem em que o núcleo os produziu. */
  readonly problemas: readonly Problema[];
  /** Texto do erro de validação de cada campo que tem um. */
  readonly porCampo: ReadonlyMap<string, string>;
  /** Campos válidos sozinhos, mas envolvidos no erro de cálculo. */
  readonly envolvidos: ReadonlySet<string>;
  /** Presente quando todos os campos são válidos. */
  readonly config: Config | undefined;
  /** Presente quando o cálculo terminou e as peças saem: há persiana para mostrar. */
  readonly g: Geometria | undefined;
}

let indice: ReadonlyMap<string, CampoDoFormulario & { titulo: string }> | undefined;

function campos(): ReadonlyMap<string, CampoDoFormulario & { titulo: string }> {
  if (indice === undefined) {
    const mapa = new Map<string, CampoDoFormulario & { titulo: string }>();
    for (const secao of secoesDoFormulario()) {
      for (const campo of secao.campos) mapa.set(campo.nome, { ...campo, titulo: secao.titulo });
    }
    indice = mapa;
  }
  return indice;
}

/** "Largura (Vão da janela)", ou "Nome do projeto". */
export function nomeLegivel(campo: string): string {
  if (campo === CAMPO_NOME) return "Nome do projeto";
  const c = campos().get(campo);
  if (c === undefined) throw new Error(`campo desconhecido: ${campo}`);
  return `${c.rotulo} (${c.titulo})`;
}

function textoDigitado(entrada: unknown, campo: CampoDoFormulario): unknown {
  if (typeof entrada !== "object" || entrada === null) return undefined;
  const secao: unknown = (entrada as Record<string, unknown>)[campo.secao];
  if (typeof secao !== "object" || secao === null) return undefined;
  return (secao as Record<string, unknown>)[campo.chave];
}

/** Texto curto, para ficar junto do campo: diz o que fazer. */
function textoDoErroDeCampo(erro: ErroDeConfig, entrada: unknown): string {
  if (erro.campo === CAMPO_NOME) {
    return 'Use de 1 a 60 caracteres, sem espaços, pontos nem \\ / : * ? " < > |.';
  }
  const campo = campos().get(erro.campo);
  if (campo === undefined) return erro.mensagem;
  const inteiro = campo.limite.inteiro === true;
  switch (erro.codigo) {
    case "ausente":
      return "Preencha este campo.";
    case "nao_numero": {
      const digitado = textoDigitado(entrada, campo);
      if (typeof digitado === "string" && digitado.trim() === "") return "Preencha este campo.";
      return inteiro ? "Digite um número inteiro." : "Digite um número, por exemplo 12,5.";
    }
    case "nao_inteiro":
      return "Digite um número inteiro.";
    case "fora_do_intervalo":
      return `Fora do intervalo: ${campo.intervalo}.`;
    default:
      return erro.mensagem;
  }
}

function campoConhecido(campo: string): boolean {
  return campo === CAMPO_NOME || campos().has(campo);
}

/**
 * @param entrada o que `montarEntrada` devolve (ou qualquer coisa: é validada)
 */
export function diagnosticar(entrada: unknown): Diagnostico {
  const validada = validarConfig(entrada);
  if (!validada.ok) {
    const porCampo = new Map<string, string>();
    const problemas: Problema[] = [];
    for (const erro of validada.erros) {
      if (campoConhecido(erro.campo)) {
        const texto = textoDoErroDeCampo(erro, entrada);
        // Um texto por campo: o primeiro erro que a validação apontou.
        if (!porCampo.has(erro.campo)) {
          porCampo.set(erro.campo, texto);
          problemas.push({
            tipo: "erro",
            texto: `${nomeLegivel(erro.campo)}: ${texto}`,
            campos: [erro.campo],
          });
        }
      } else {
        // Erro do arquivo todo (raiz, esquema...): não acontece pelo formulário.
        problemas.push({ tipo: "erro", texto: erro.mensagem, campos: [] });
      }
    }
    return { problemas, porCampo, envolvidos: new Set(), config: undefined, g: undefined };
  }

  const config = validada.config;
  const calculo = calcular(config);
  const avisos: Problema[] = calculo.avisos.map((aviso) => ({
    tipo: "aviso",
    texto: textoDoAviso(aviso),
    campos: CAMPOS_DO_AVISO[aviso.codigo],
  }));
  if (!calculo.ok) {
    const envolvidos = CAMPOS_DO_ERRO[calculo.erro.codigo];
    return {
      problemas: [
        { tipo: "erro", texto: textoDoErroDeCalculo(calculo.erro), campos: envolvidos },
        ...avisos,
      ],
      porCampo: new Map(),
      envolvidos: new Set(envolvidos),
      config,
      g: undefined,
    };
  }
  // O cálculo fechou, mas uma peça pode não sair: conferir antes de mostrar a persiana.
  const recusa = recusaDePeca(calculo.g);
  if (recusa !== undefined) {
    return {
      problemas: [{ tipo: "erro", texto: recusa.texto, campos: recusa.campos }, ...avisos],
      porCampo: new Map(),
      envolvidos: new Set(recusa.campos),
      config,
      g: undefined,
    };
  }
  avisos.push(...avisosDosGabaritos(calculo.g, config.gabaritos));
  return { problemas: avisos, porCampo: new Map(), envolvidos: new Set(), config, g: calculo.g };
}

/** "1 erro", "2 erros"; vazio quando não há. */
export function contagemDeErros(quantos: number): string {
  if (quantos <= 0) return "";
  return quantos === 1 ? "1 erro" : `${quantos} erros`;
}

/** Quantos campos de cada seção têm erro de validação ou estão envolvidos no erro de cálculo. */
export function errosPorSecao(d: Diagnostico): Map<string, number> {
  const contagem = new Map<string, number>();
  const marcados = new Set<string>([...d.porCampo.keys(), ...d.envolvidos]);
  for (const nome of marcados) {
    const campo = campos().get(nome);
    if (campo === undefined) continue;
    contagem.set(campo.secao, (contagem.get(campo.secao) ?? 0) + 1);
  }
  return contagem;
}
