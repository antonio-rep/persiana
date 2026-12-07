// Só para testes: conta os objetos do Manifold que foram criados e ainda não
// tiveram `delete()`. Cada objeto devolvido pelo WASM ocupa memória fora do
// alcance do coletor do JavaScript até ser apagado; contar é exato e imediato,
// ao contrário de medir o tamanho do heap do WASM, que só cresce aos saltos.
import type { ManifoldToplevel } from "manifold-3d";

export interface ContagemDeVivos {
  /** Objetos criados desde o início da contagem e ainda não apagados. */
  vivos(): number;
  /** Quantos objetos foram criados desde o início da contagem. */
  criados(): number;
  /** Desfaz a instrumentação. Chamar sempre, em `finally`. */
  parar(): void;
}

type Funcao = (this: unknown, ...args: unknown[]) => unknown;

const CLASSES = ["Manifold", "CrossSection"] as const;

/**
 * Instrumenta as classes do Manifold: todo método, estático ou de instância,
 * que devolve um objeto dessas classes (ou uma lista deles) registra o objeto;
 * `delete()` tira do registro. `new m.Manifold(...)` não passa por aqui: a
 * aplicação não usa (se passar a usar, a contagem de `criados` não muda e o
 * teste que a confere acusa).
 *
 * Uma contagem por vez por módulo.
 */
export function contarVivos(m: ManifoldToplevel): ContagemDeVivos {
  const vivos = new Set<object>();
  let criados = 0;
  const desfazer: (() => void)[] = [];
  const classes = CLASSES.map((nome) => m[nome] as unknown as { prototype: object });

  const ehObjeto = (valor: unknown): valor is object =>
    typeof valor === "object" &&
    valor !== null &&
    classes.some((classe) => valor instanceof (classe as unknown as new () => object));

  const registrar = (valor: unknown): void => {
    if (Array.isArray(valor)) {
      for (const item of valor) registrar(item);
      return;
    }
    if (ehObjeto(valor) && !vivos.has(valor)) {
      vivos.add(valor);
      criados += 1;
    }
  };

  const instrumentar = (alvo: object, estatico: boolean): void => {
    for (const nome of Object.getOwnPropertyNames(alvo)) {
      if (nome === "constructor" || (estatico && ["prototype", "length", "name"].includes(nome))) {
        continue;
      }
      const descritor = Object.getOwnPropertyDescriptor(alvo, nome);
      if (descritor === undefined || typeof descritor.value !== "function") continue;
      if (descritor.writable !== true && descritor.configurable !== true) {
        throw new Error(`contarVivos: não dá para instrumentar ${nome}`);
      }
      const original = descritor.value as Funcao;
      const trocado: Funcao =
        nome === "delete"
          ? function (this: unknown, ...args: unknown[]): unknown {
              const resultado = original.apply(this, args);
              if (typeof this === "object" && this !== null) vivos.delete(this);
              return resultado;
            }
          : function (this: unknown, ...args: unknown[]): unknown {
              const resultado = original.apply(this, args);
              // Método que devolve o próprio objeto não cria nada.
              if (resultado !== this) registrar(resultado);
              return resultado;
            };
      Object.defineProperty(alvo, nome, { ...descritor, value: trocado });
      desfazer.push(() => {
        Object.defineProperty(alvo, nome, descritor);
      });
    }
  };

  // Os métodos ficam espalhados pela cadeia de protótipos (os do embind, os
  // que o `setup()` acrescenta e o `delete()` da classe base, comum às duas).
  const feitos = new Set<object>();
  for (const classe of classes) {
    instrumentar(classe, true);
    let alvo: object | null = classe.prototype;
    while (alvo !== null && alvo !== Object.prototype) {
      if (!feitos.has(alvo)) {
        feitos.add(alvo);
        instrumentar(alvo, false);
      }
      alvo = Object.getPrototypeOf(alvo) as object | null;
    }
  }
  if (!desfazer.length || typeof (classes[0]?.prototype as { delete?: unknown }).delete !== "function") {
    throw new Error("contarVivos: classes do Manifold sem o formato esperado");
  }

  return {
    vivos: () => vivos.size,
    criados: () => criados,
    parar: () => {
      for (const volta of desfazer.splice(0).reverse()) volta();
    },
  };
}
