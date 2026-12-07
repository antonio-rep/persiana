/**
 * Mensagens trocadas entre a página e o worker de geometria.
 *
 * Tudo que chega por `postMessage` é tratado como `unknown` e conferido aqui
 * antes de ser usado, dos dois lados.
 */

/** Peças que o worker sabe gerar. Cresce na fase 4. */
export const PECAS = [
  "ponteira",
  "passador",
  "suporte_guia",
  "tambor",
  "roldana",
  "sapata",
  "cunho",
  "teste_suporte",
] as const;
export type NomePeca = (typeof PECAS)[number];

export interface PedidoPeca {
  tipo: "peca";
  id: number;
  peca: NomePeca;
  /**
   * Configuração da persiana. Aqui só se confere que é um objeto; o worker
   * valida campo a campo com `validarConfig` antes de calcular.
   */
  config: Record<string, unknown>;
}

export type Pedido = PedidoPeca;

export interface RespostaPeca {
  tipo: "peca";
  id: number;
  peca: NomePeca;
  /** 3 números por vértice, em mm */
  posicoes: Float32Array;
  /** 3 índices por triângulo */
  indices: Uint32Array;
  /** mm³ */
  volume: number;
  /** tempo de carregar o Manifold (0 se já estava carregado) + gerar a peça */
  milissegundos: number;
}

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

export function ehPedido(valor: unknown): valor is Pedido {
  return (
    ehRegistro(valor) &&
    valor["tipo"] === "peca" &&
    ehIdValido(valor["id"]) &&
    ehNomePeca(valor["peca"]) &&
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
      ehNomePeca(valor["peca"]) &&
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
