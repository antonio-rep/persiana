/**
 * Mensagens trocadas entre a página e o worker de geometria.
 *
 * Tudo que chega por `postMessage` é tratado como `unknown` e conferido aqui
 * antes de ser usado, dos dois lados.
 */

/**
 * Peças que o gerar.py também faz, na ordem do `construir(g)` dele.
 * `travessa` sai em vários arquivos: o pedido diz qual com `segmento` (D48).
 */
export const PECAS_DO_GERAR_PY = [
  "ponteira",
  "passador",
  "suporte_guia",
  "travessa",
  "emenda_travessa",
  "tambor",
  "roldana",
  "sapata",
  "cunho",
  "teste_suporte",
] as const;

/** Gabaritos: peças só da aplicação web, sem referência no gerar.py (D50). */
export const GABARITOS = [
  "gabarito_corte",
  "gabarito_passo",
  "gabarito_batente",
  "gabarito_berco",
  "guia_furo_fundo",
  "guia_furo_aba",
  "calco_dilatacao",
] as const;
export type NomeGabarito = (typeof GABARITOS)[number];

/** Tudo que o worker sabe gerar: primeiro as peças da persiana, depois os gabaritos. */
export const PECAS = [...PECAS_DO_GERAR_PY, ...GABARITOS] as const;
export type NomePeca = (typeof PECAS)[number];

/** Teto de segurança: `calcular()` não passa de algumas dezenas de segmentos. */
export const MAX_SEGMENTOS = 200;

/**
 * Uma peça pedida: o nome e, só na travessa, o número do grupo de segmentos
 * (`travessa_1`, `travessa_2`...). Nas outras peças o campo não existe.
 */
export type PecaPedida =
  | { readonly peca: Exclude<NomePeca, "travessa">; readonly segmento?: never }
  | { readonly peca: "travessa"; readonly segmento: number };

export function ehSegmento(valor: unknown): valor is number {
  return (
    typeof valor === "number" &&
    Number.isInteger(valor) &&
    valor >= 1 &&
    valor <= MAX_SEGMENTOS
  );
}

/** Monta uma peça pedida a partir de valores soltos; lança se não combinam. */
export function pecaPedida(peca: NomePeca, segmento?: number): PecaPedida {
  if (peca === "travessa") {
    if (!ehSegmento(segmento)) throw new Error("travessa: falta o número do segmento");
    return { peca, segmento };
  }
  if (segmento !== undefined) throw new Error(`${peca}: a peça não tem segmento`);
  return { peca };
}

interface BaseDoPedido {
  tipo: "peca";
  id: number;
  /**
   * Configuração da persiana. Aqui só se confere que é um objeto; o worker
   * valida campo a campo com `validarConfig` antes de calcular.
   */
  config: Record<string, unknown>;
}

export type PedidoPeca = BaseDoPedido & PecaPedida;

export type Pedido = PedidoPeca;

interface BaseDaResposta {
  tipo: "peca";
  id: number;
  /** 3 números por vértice, em mm */
  posicoes: Float32Array;
  /** 3 índices por triângulo */
  indices: Uint32Array;
  /** mm³ */
  volume: number;
  /** tempo de carregar o Manifold (0 se já estava carregado) + gerar a peça */
  milissegundos: number;
}

export type RespostaPeca = BaseDaResposta & PecaPedida;

export interface RespostaErro {
  tipo: "erro";
  /** -1 quando o pedido era inválido e não tinha `id` aproveitável */
  id: number;
  mensagem: string;
}

export type Resposta = RespostaPeca | RespostaErro;

/** Teto de segurança para o tamanho de uma malha recebida. */
export const MAX_VERTICES = 2_000_000;
export const MAX_TRIANGULOS = 4_000_000;

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function ehIdValido(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isSafeInteger(valor) && valor >= 0;
}

function ehNumeroFinito(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

function ehNomePeca(valor: unknown): valor is NomePeca {
  return typeof valor === "string" && (PECAS as readonly string[]).includes(valor);
}

/**
 * `segmento` só na travessa, e nela sempre. Nas outras peças a chave nem pode
 * existir (nem com `undefined`).
 */
function pecaESegmentoCombinam(valor: Record<string, unknown>): boolean {
  if (!ehNomePeca(valor["peca"])) return false;
  if (valor["peca"] === "travessa") {
    return Object.hasOwn(valor, "segmento") && ehSegmento(valor["segmento"]);
  }
  return !("segmento" in valor);
}

export function ehPedido(valor: unknown): valor is Pedido {
  return (
    ehRegistro(valor) &&
    valor["tipo"] === "peca" &&
    ehIdValido(valor["id"]) &&
    pecaESegmentoCombinam(valor) &&
    ehRegistro(valor["config"])
  );
}

export function ehResposta(valor: unknown): valor is Resposta {
  if (!ehRegistro(valor)) {
    return false;
  }
  if (valor["tipo"] === "erro") {
    const id = valor["id"];
    return (
      (ehIdValido(id) || id === -1) && typeof valor["mensagem"] === "string"
    );
  }
  if (valor["tipo"] === "peca") {
    const posicoes = valor["posicoes"];
    const indices = valor["indices"];
    return (
      ehIdValido(valor["id"]) &&
      pecaESegmentoCombinam(valor) &&
      posicoes instanceof Float32Array &&
      indices instanceof Uint32Array &&
      posicoes.length > 0 &&
      posicoes.length % 3 === 0 &&
      posicoes.length / 3 <= MAX_VERTICES &&
      indices.length > 0 &&
      indices.length % 3 === 0 &&
      indices.length / 3 <= MAX_TRIANGULOS &&
      ehNumeroFinito(valor["volume"]) &&
      ehNumeroFinito(valor["milissegundos"])
    );
  }
  return false;
}
