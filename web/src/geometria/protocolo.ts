/**
 * Mensagens trocadas entre a página e o worker de geometria.
 *
 * Tudo que chega por `postMessage` é tratado como `unknown` e conferido aqui
 * antes de ser usado, dos dois lados.
 */

export interface PedidoProva {
  tipo: "prova";
  id: number;
}

export type Pedido = PedidoProva;

export interface RespostaProva {
  tipo: "prova";
  id: number;
  volume: number;
  triangulos: number;
  genero: number;
  /** tempo de carregar o Manifold (0 se já estava carregado) + calcular */
  milissegundos: number;
}

export interface RespostaErro {
  tipo: "erro";
  /** -1 quando o pedido era inválido e não tinha `id` aproveitável */
  id: number;
  mensagem: string;
}

export type Resposta = RespostaProva | RespostaErro;

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function ehIdValido(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isSafeInteger(valor) && valor >= 0;
}

function ehNumeroFinito(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

export function ehPedido(valor: unknown): valor is Pedido {
  return ehRegistro(valor) && valor["tipo"] === "prova" && ehIdValido(valor["id"]);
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
  if (valor["tipo"] === "prova") {
    return (
      ehIdValido(valor["id"]) &&
      ehNumeroFinito(valor["volume"]) &&
      ehNumeroFinito(valor["triangulos"]) &&
      ehNumeroFinito(valor["genero"]) &&
      ehNumeroFinito(valor["milissegundos"])
    );
  }
  return false;
}
