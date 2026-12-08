import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import {
  MODELO_DO_MODO,
  VALOR_QUE_DESLIGA,
  VARIAVEL_DO_MODO,
  modoDoServiceWorker,
  montarDesligamento,
  montarServiceWorker,
  montarServiceWorkerDoBuild,
} from "./montar";
import type { ArquivoDoBuild } from "./montar";

const ler = (arquivo: string): string => readFileSync(new URL(`./${arquivo}`, import.meta.url), "utf8");
const NORMAL = ler("sw-modelo.js");
const DESLIGAMENTO = ler("sw-desligamento.js");

const BUILD: ArquivoDoBuild[] = [
  { nome: "index.html", conteudo: "<!doctype html>" },
  { nome: "assets/index-abc.js", conteudo: "console.log(1)" },
];

// --- qual `sw.js` o build emite ---

describe("modo do service worker no build", () => {
  it("os nomes combinados", () => {
    expect(VARIAVEL_DO_MODO).toBe("PERSIANA_SW");
    expect(VALOR_QUE_DESLIGA).toBe("desligar");
    expect(MODELO_DO_MODO).toEqual({ normal: "sw-modelo.js", desligamento: "sw-desligamento.js" });
  });

  it("sem a variável, vazia ou `normal`: o normal; só `desligar` desliga", () => {
    expect(modoDoServiceWorker(undefined)).toBe("normal");
    expect(modoDoServiceWorker("")).toBe("normal");
    expect(modoDoServiceWorker("normal")).toBe("normal");
    expect(modoDoServiceWorker("desligar")).toBe("desligamento");
  });

  it.each(["1", "true", "sim", "Desligar", "DESLIGAR", " desligar", "desligar ", "desligamento", "off", "0", "Normal"])(
    "valor %j: o build recusa em vez de adivinhar",
    (valor) => {
      expect(() => modoDoServiceWorker(valor)).toThrow("PERSIANA_SW com valor não aceito");
    },
  );

  it("build padrão: lê só o modelo normal e emite o service worker normal", () => {
    for (const valor of [undefined, "", "normal"]) {
      const lidos: string[] = [];
      const saida = montarServiceWorkerDoBuild(
        valor,
        (arquivo) => {
          lidos.push(arquivo);
          return ler(arquivo);
        },
        BUILD,
      );
      expect(lidos).toEqual(["sw-modelo.js"]);
      expect(saida.modo).toBe("normal");
      expect(saida.texto).toBe(montarServiceWorker(NORMAL, BUILD));
      expect(saida.texto).toContain('addEventListener("fetch"');
      expect(saida.texto).not.toMatch(/unregister|skipWaiting/);
    }
  });

  it("este processo de teste não está com o desligamento ligado", () => {
    // Guarda contra a variável esquecida ligada no terminal ou na publicação.
    expect(modoDoServiceWorker(process.env[VARIAVEL_DO_MODO])).toBe("normal");
  });

  it("build com `desligar`: lê só o modelo de desligamento e o emite sem troca nenhuma", () => {
    const lidos: string[] = [];
    const saida = montarServiceWorkerDoBuild(
      "desligar",
      (arquivo) => {
        lidos.push(arquivo);
        return ler(arquivo);
      },
      BUILD,
    );
    expect(lidos).toEqual(["sw-desligamento.js"]);
    expect(saida.modo).toBe("desligamento");
    expect(saida.texto).toBe(DESLIGAMENTO);
    // Não depende do build: sai mesmo de um build sem página.
    expect(montarServiceWorkerDoBuild("desligar", ler, []).texto).toBe(DESLIGAMENTO);
  });

  it("valor não aceito: lança antes de ler qualquer modelo", () => {
    const lidos: string[] = [];
    expect(() =>
      montarServiceWorkerDoBuild(
        "sim",
        (arquivo) => {
          lidos.push(arquivo);
          return ler(arquivo);
        },
        BUILD,
      ),
    ).toThrow("PERSIANA_SW com valor não aceito");
    expect(lidos).toEqual([]);
  });

  it("os dois textos são diferentes: o navegador vê a troca do sw.js", () => {
    expect(DESLIGAMENTO).not.toBe(montarServiceWorker(NORMAL, BUILD));
  });
});

describe("montarDesligamento: recusa modelo que não desliga", () => {
  it("aceita o modelo de desligamento como está", () => {
    expect(montarDesligamento(DESLIGAMENTO)).toBe(DESLIGAMENTO);
  });

  it("recusa o modelo normal e texto vazio", () => {
    expect(() => montarDesligamento(NORMAL)).toThrow("modelo de desligamento");
    expect(() => montarDesligamento(montarServiceWorker(NORMAL, BUILD))).toThrow("modelo de desligamento");
    expect(() => montarDesligamento("")).toThrow("modelo de desligamento sem");
  });

  it.each([
    ['self.addEventListener("fetch", () => {});', "ouvinte de fetch"],
    ["self.addEventListener('fetch', () => {});", "ouvinte de fetch com aspas simples"],
    ["self.onfetch = () => {};", "onfetch"],
    ['importScripts("x.js");', "importScripts"],
    ['fetch("x");', "rede própria"],
    ['eval("1");', "eval"],
    ['new Function("1");', "new Function"],
    ["self.clients.claim();", "clients.claim"],
    ["self.clients.matchAll({ includeUncontrolled: true });", "janelas não controladas"],
    ['const u = "https://exemplo.test/";', "endereço de outra origem"],
    ['const V = "__VERSAO__";', "marca do modelo normal"],
  ])("recusa o modelo acrescido de %s (%s)", (trecho) => {
    expect(() => montarDesligamento(`${DESLIGAMENTO}\n${trecho}\n`)).toThrow("modelo de desligamento com");
  });

  it.each(["skipWaiting", "unregister", "caches.delete", '"persiana-3d:"', '"install"', '"activate"'])(
    "recusa o modelo sem %s",
    (parte) => {
      expect(DESLIGAMENTO).toContain(parte);
      expect(() => montarDesligamento(DESLIGAMENTO.split(parte).join("x"))).toThrow("modelo de desligamento sem");
    },
  );
});

// --- o próprio script, rodando com `caches`, `clients` e `registration` de mentira ---

const ESCOPO = "https://exemplo.test/persiana-3d/";

interface Evento {
  espera?: Promise<unknown>;
  waitUntil(p: Promise<unknown>): void;
}

function evento(): Evento {
  const e: Evento = {
    waitUntil(p) {
      e.espera = p;
    },
  };
  return e;
}

interface Janela {
  url: string;
  navigate(url: string): Promise<unknown>;
}

interface Bancada {
  caches: Set<string>;
  /** Tudo o que o script chamou, na ordem. */
  chamadas: string[];
  ouvintes: Map<string, ((e: Evento) => unknown)[]>;
  janelas: Janela[];
  opcoesDoMatchAll: unknown[];
  desregistros: number;
  esperas: number;
  /** Defeitos a provocar; cada um lança ou rejeita na chamada correspondente. */
  defeito: {
    keys?: () => Promise<string[]>;
    apagar?: (nome: string) => Promise<boolean>;
    unregister?: () => Promise<boolean>;
    matchAll?: () => Promise<Janela[]>;
    skipWaiting?: () => Promise<void>;
  };
  self: Record<string, unknown>;
  disparar(tipo: string, e: Evento): void;
}

function janela(b: Pick<Bancada, "chamadas">, url: string, navegar?: (url: string) => Promise<unknown>): Janela {
  return {
    url,
    navigate(destino: string) {
      b.chamadas.push(`navigate ${destino}`);
      return navegar === undefined ? Promise.resolve(null) : navegar(destino);
    },
  };
}

function bancada(cachesIniciais: readonly string[] = []): Bancada {
  const b: Bancada = {
    caches: new Set(cachesIniciais),
    chamadas: [],
    ouvintes: new Map(),
    janelas: [],
    opcoesDoMatchAll: [],
    desregistros: 0,
    esperas: 0,
    defeito: {},
    self: {},
    disparar(tipo, e) {
      const ouvintes = b.ouvintes.get(tipo);
      if (ouvintes === undefined) throw new Error(`sem ouvinte de ${tipo}`);
      for (const ouvinte of ouvintes) ouvinte(e);
    },
  };
  b.self = {
    addEventListener(tipo: string, ouvinte: (e: Evento) => unknown) {
      b.ouvintes.set(tipo, [...(b.ouvintes.get(tipo) ?? []), ouvinte]);
    },
    skipWaiting() {
      b.chamadas.push("skipWaiting");
      b.esperas += 1;
      return b.defeito.skipWaiting === undefined ? Promise.resolve() : b.defeito.skipWaiting();
    },
    registration: {
      scope: ESCOPO,
      unregister() {
        b.chamadas.push("unregister");
        if (b.defeito.unregister !== undefined) return b.defeito.unregister();
        b.desregistros += 1;
        return Promise.resolve(true);
      },
    },
    caches: {
      keys() {
        b.chamadas.push("caches.keys");
        return b.defeito.keys === undefined ? Promise.resolve([...b.caches]) : b.defeito.keys();
      },
      delete(nome: string) {
        b.chamadas.push(`caches.delete ${nome}`);
        if (b.defeito.apagar !== undefined) return b.defeito.apagar(nome);
        return Promise.resolve(b.caches.delete(nome));
      },
      open() {
        throw new Error("o desligamento não abre cache");
      },
    },
    clients: {
      matchAll(opcoes?: unknown) {
        b.chamadas.push("clients.matchAll");
        b.opcoesDoMatchAll.push(opcoes);
        return b.defeito.matchAll === undefined ? Promise.resolve([...b.janelas]) : b.defeito.matchAll();
      },
      claim() {
        throw new Error("o desligamento não assume janelas");
      },
    },
  };
  return b;
}

/** Roda o texto do service worker. Só existe o que um service worker tem e ele pode usar. */
function ligar(b: Bancada, texto: string = DESLIGAMENTO): void {
  const proibido = (nome: string) => () => {
    b.chamadas.push(nome);
    throw new Error(`o desligamento não usa ${nome}`);
  };
  runInNewContext(texto, {
    self: b.self,
    caches: b.self["caches"],
    clients: b.self["clients"],
    registration: b.self["registration"],
    fetch: proibido("fetch"),
    importScripts: proibido("importScripts"),
    setTimeout: proibido("setTimeout"),
  });
}

async function ativar(b: Bancada): Promise<void> {
  const e = evento();
  b.disparar("activate", e);
  // A promessa nasce no contexto do `vm`: não é instância do `Promise` daqui.
  expect(typeof (e.espera as { then?: unknown } | undefined)?.then).toBe("function");
  // Nenhuma falha chega ao navegador: a promessa entregue sempre cumpre.
  await expect(e.espera).resolves.toBeUndefined();
}

const CACHES = ["persiana-3d:abc", "persiana-3d:velha", "persiana-3d:", "outra-pagina:v1", "persiana", "Persiana-3D:x", "x-persiana-3d:y", "persiana-3d"];
const DA_APLICACAO = ["persiana-3d:abc", "persiana-3d:velha", "persiana-3d:"];
const DOS_OUTROS = ["outra-pagina:v1", "persiana", "Persiana-3D:x", "x-persiana-3d:y", "persiana-3d"];

function comDuasJanelas(): Bancada {
  const b = bancada(CACHES);
  b.janelas = [janela(b, `${ESCOPO}`), janela(b, `${ESCOPO}index.html#p=1;vao.largura=1200`)];
  ligar(b);
  return b;
}

describe("desligamento: o texto", () => {
  it("é script clássico em modo estrito, sem marca do build para trocar", () => {
    expect(DESLIGAMENTO).toContain('"use strict";');
    expect(DESLIGAMENTO).not.toMatch(/__[A-Z]+__/);
  });

  it("não importa script, não usa eval, não busca na rede, não cita outra origem, não assume janelas", () => {
    expect(DESLIGAMENTO).not.toMatch(/importScripts|\bimport\b|\bexport\b|\beval\b|new Function/);
    expect(DESLIGAMENTO).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon/);
    expect(DESLIGAMENTO).not.toMatch(/https?:\/\//);
    expect(DESLIGAMENTO).not.toMatch(/\.claim\(|includeUncontrolled/);
    expect(DESLIGAMENTO).not.toMatch(/caches\.open|\.put\(|\.add(All)?\(/);
  });

  it("carregar o script só registra `install` e `activate`: nada de `fetch`, nada mais roda", () => {
    const b = bancada(CACHES);
    ligar(b);
    expect([...b.ouvintes.keys()].sort()).toEqual(["activate", "install"]);
    expect(b.ouvintes.get("install")).toHaveLength(1);
    expect(b.ouvintes.get("activate")).toHaveLength(1);
    expect(b.ouvintes.has("fetch")).toBe(false);
    expect(b.self["onfetch"]).toBeUndefined();
    expect(b.chamadas).toEqual([]);
  });

  it("carrega mesmo num ambiente sem `caches`, `clients` nem `registration`", () => {
    const ouvintes: string[] = [];
    expect(() =>
      runInNewContext(DESLIGAMENTO, { self: { addEventListener: (tipo: string) => ouvintes.push(tipo) } }),
    ).not.toThrow();
    expect(ouvintes.sort()).toEqual(["activate", "install"]);
  });
});

describe("desligamento: instalação", () => {
  it("assume na hora (skipWaiting), sem guardar nem buscar nada", () => {
    const b = bancada(CACHES);
    ligar(b);
    const e = evento();
    b.disparar("install", e);
    expect(b.chamadas).toEqual(["skipWaiting"]);
    expect([...b.caches].sort()).toEqual([...CACHES].sort());
  });

  it("skipWaiting que rejeita ou lança: a instalação não falha", async () => {
    const rejeicoes: unknown[] = [];
    const ouvir = (motivo: unknown): void => {
      rejeicoes.push(motivo);
    };
    process.on("unhandledRejection", ouvir);
    try {
      for (const defeito of [
        () => Promise.reject(new Error("recusado")),
        () => {
          throw new Error("lançou");
        },
        () => undefined as unknown as Promise<void>,
      ]) {
        const b = bancada();
        ligar(b);
        b.defeito.skipWaiting = defeito;
        const e = evento();
        expect(() => b.disparar("install", e)).not.toThrow();
        // Se entregar promessa ao navegador, ela não pode rejeitar.
        if (e.espera !== undefined) await expect(e.espera).resolves.toBeUndefined();
      }
      await new Promise((resolver) => setImmediate(resolver));
    } finally {
      process.off("unhandledRejection", ouvir);
    }
    expect(rejeicoes).toEqual([]);
  });
});

describe("desligamento: ativação", () => {
  it("apaga só os caches `persiana-3d:` e deixa os de outras páginas da origem", async () => {
    const b = comDuasJanelas();
    await ativar(b);
    expect([...b.caches].sort()).toEqual([...DOS_OUTROS].sort());
    const apagados = b.chamadas.filter((c) => c.startsWith("caches.delete ")).map((c) => c.slice(14));
    expect(apagados.sort()).toEqual([...DA_APLICACAO].sort());
  });

  it("desregistra, uma vez", async () => {
    const b = comDuasJanelas();
    await ativar(b);
    expect(b.desregistros).toBe(1);
    expect(b.chamadas.filter((c) => c === "unregister")).toHaveLength(1);
  });

  it("manda cada janela recarregar o próprio endereço, com o fragmento", async () => {
    const b = comDuasJanelas();
    await ativar(b);
    expect(b.chamadas.filter((c) => c.startsWith("navigate "))).toEqual([
      `navigate ${ESCOPO}`,
      `navigate ${ESCOPO}index.html#p=1;vao.largura=1200`,
    ]);
  });

  it("só janelas controladas: `matchAll` sem `includeUncontrolled` (senão a página recarregaria sem parar)", async () => {
    const b = comDuasJanelas();
    await ativar(b);
    expect(b.opcoesDoMatchAll).toHaveLength(1);
    const opcoes = b.opcoesDoMatchAll[0] as Record<string, unknown> | undefined;
    expect(opcoes?.["includeUncontrolled"]).toBeUndefined();
    expect(opcoes?.["type"] ?? "window").toBe("window");
  });

  it("recarrega por último: a janela nova já não encontra cache nem registro", async () => {
    const b = comDuasJanelas();
    await ativar(b);
    const primeiraNavegacao = b.chamadas.findIndex((c) => c.startsWith("navigate "));
    const antes = b.chamadas.slice(0, primeiraNavegacao);
    expect(antes).toContain("unregister");
    expect(antes.filter((c) => c.startsWith("caches.delete "))).toHaveLength(DA_APLICACAO.length);
    expect(b.chamadas.slice(primeiraNavegacao).every((c) => c.startsWith("navigate "))).toBe(true);
  });

  it("recarregar espera a limpeza e o desregistro terminarem", async () => {
    const b = comDuasJanelas();
    let soltar: (valor: boolean) => void = () => undefined;
    b.defeito.unregister = () =>
      new Promise<boolean>((resolver) => {
        soltar = resolver;
      });
    const e = evento();
    b.disparar("activate", e);
    await new Promise((resolver) => setImmediate(resolver));
    // O desregistro parado não segura a limpeza, que já terminou.
    expect([...b.caches].sort()).toEqual([...DOS_OUTROS].sort());
    expect(b.chamadas.some((c) => c.startsWith("navigate ") || c === "clients.matchAll")).toBe(false);
    soltar(true);
    await e.espera;
    expect(b.chamadas.filter((c) => c.startsWith("navigate "))).toHaveLength(2);
  });

  it("sem cache e sem janela (a página recém recarregada registrando de novo): desregistra e mais nada", async () => {
    const b = bancada();
    ligar(b);
    b.disparar("install", evento());
    await ativar(b);
    expect(b.chamadas.sort()).toEqual(["caches.keys", "clients.matchAll", "skipWaiting", "unregister"].sort());
    expect(b.desregistros).toBe(1);
  });

  it("não busca na rede, não importa script, não usa relógio, não abre cache, não assume janelas", async () => {
    const b = comDuasJanelas();
    b.disparar("install", evento());
    await ativar(b);
    for (const chamada of b.chamadas) {
      expect(chamada).toMatch(/^(skipWaiting|caches\.keys|caches\.delete .+|unregister|clients\.matchAll|navigate .+)$/);
    }
  });
});

describe("desligamento: falha em uma etapa não impede as outras", () => {
  const rejeita = (): Promise<never> => Promise.reject(new Error("defeito provocado"));
  const lanca = (): never => {
    throw new Error("defeito provocado");
  };

  it.each([
    ["rejeita", rejeita],
    ["lança", lanca],
  ])("listar os caches %s: desregistra e recarrega mesmo assim", async (_nome, defeito) => {
    const b = comDuasJanelas();
    b.defeito.keys = defeito;
    await ativar(b);
    expect(b.desregistros).toBe(1);
    expect(b.chamadas.filter((c) => c.startsWith("navigate "))).toHaveLength(2);
    expect([...b.caches].sort()).toEqual([...CACHES].sort());
  });

  it.each([
    ["rejeita", rejeita],
    ["lança", lanca],
  ])("apagar um cache %s: os outros são apagados, desregistra e recarrega", async (_nome, defeito) => {
    const b = comDuasJanelas();
    b.defeito.apagar = (nome) => (nome === "persiana-3d:abc" ? defeito() : Promise.resolve(b.caches.delete(nome)));
    await ativar(b);
    expect([...b.caches].sort()).toEqual(["persiana-3d:abc", ...DOS_OUTROS].sort());
    expect(b.desregistros).toBe(1);
    expect(b.chamadas.filter((c) => c.startsWith("navigate "))).toHaveLength(2);
  });

  it.each([
    ["rejeita", rejeita],
    ["lança", lanca],
    ["devolve false", () => Promise.resolve(false)],
  ])("desregistrar %s: os caches são apagados e as janelas recarregam", async (_nome, defeito) => {
    const b = comDuasJanelas();
    b.defeito.unregister = defeito;
    await ativar(b);
    expect([...b.caches].sort()).toEqual([...DOS_OUTROS].sort());
    expect(b.chamadas.filter((c) => c.startsWith("navigate "))).toHaveLength(2);
  });

  it.each([
    ["rejeita", rejeita],
    ["lança", lanca],
    ["devolve algo que não é lista", () => Promise.resolve(undefined as unknown as Janela[])],
  ])("listar as janelas %s: os caches são apagados e desregistra", async (_nome, defeito) => {
    const b = comDuasJanelas();
    b.defeito.matchAll = defeito;
    await ativar(b);
    expect([...b.caches].sort()).toEqual([...DOS_OUTROS].sort());
    expect(b.desregistros).toBe(1);
    expect(b.chamadas.some((c) => c.startsWith("navigate "))).toBe(false);
  });

  it.each([
    ["rejeita", rejeita],
    ["lança", lanca],
  ])("recarregar uma janela %s: as outras recarregam", async (_nome, defeito) => {
    const b = bancada(CACHES);
    b.janelas = [
      janela(b, `${ESCOPO}?a`, defeito),
      janela(b, `${ESCOPO}?b`),
      { url: `${ESCOPO}?sem-navigate` } as unknown as Janela,
      janela(b, `${ESCOPO}?c`),
    ];
    ligar(b);
    await ativar(b);
    expect(b.chamadas.filter((c) => c.startsWith("navigate "))).toEqual([
      `navigate ${ESCOPO}?a`,
      `navigate ${ESCOPO}?b`,
      `navigate ${ESCOPO}?c`,
    ]);
    expect([...b.caches].sort()).toEqual([...DOS_OUTROS].sort());
    expect(b.desregistros).toBe(1);
  });

  it("tudo falha ao mesmo tempo: a ativação ainda cumpre", async () => {
    const b = comDuasJanelas();
    b.defeito = { keys: lanca, unregister: rejeita, matchAll: lanca };
    await ativar(b);
    expect([...b.caches].sort()).toEqual([...CACHES].sort());
  });

  it("sem `caches`, `clients` e `registration` no ambiente: a ativação ainda cumpre", async () => {
    const b = bancada();
    for (const falta of ["caches", "clients", "registration"]) {
      const c = bancada(CACHES);
      c.janelas = [janela(c, ESCOPO)];
      delete c.self[falta];
      ligar(c);
      await ativar(c);
      if (falta !== "caches") expect([...c.caches].sort(), falta).toEqual([...DOS_OUTROS].sort());
      if (falta !== "registration") expect(c.desregistros, falta).toBe(1);
      if (falta !== "clients") expect(c.chamadas, falta).toContain(`navigate ${ESCOPO}`);
    }
    b.self = { addEventListener: b.self["addEventListener"] };
    ligar(b);
    await ativar(b);
  });

  it("evento sem `waitUntil` (ou que lança): o ouvinte não lança", () => {
    const b = comDuasJanelas();
    expect(() => b.disparar("activate", {} as Evento)).not.toThrow();
    expect(() =>
      b.disparar("activate", {
        waitUntil() {
          throw new Error("InvalidStateError");
        },
      }),
    ).not.toThrow();
  });
});
