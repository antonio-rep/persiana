import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import {
  MARCA_DA_VERSAO,
  MARCA_DOS_ARQUIVOS,
  entraNoCache,
  montarServiceWorker,
  versaoDosArquivos,
} from "./montar";
import type { ArquivoDoBuild } from "./montar";

const MODELO = readFileSync(new URL("./sw-modelo.js", import.meta.url), "utf8");

const BUILD: ArquivoDoBuild[] = [
  { nome: "index.html", conteudo: "<!doctype html>" },
  { nome: "assets/index-abc.js", conteudo: "console.log(1)" },
  { nome: "assets/index-abc.js.map", conteudo: "{}" },
  { nome: "assets/index-def.css", conteudo: "body{}" },
  { nome: "assets/worker-ghi.js", conteudo: "self" },
  { nome: "assets/manifold-jkl.wasm", conteudo: new Uint8Array([0, 97, 115, 109]) },
];
const GUARDADOS = [
  "assets/index-abc.js",
  "assets/index-def.css",
  "assets/manifold-jkl.wasm",
  "assets/worker-ghi.js",
  "index.html",
];

describe("montarServiceWorker", () => {
  it("o modelo tem as duas marcas, uma vez cada", () => {
    expect(MODELO.split(MARCA_DA_VERSAO).length).toBe(2);
    expect(MODELO.split(MARCA_DOS_ARQUIVOS).length).toBe(2);
  });

  it("lista os arquivos em ordem, sem mapas de código e sem o próprio sw.js", () => {
    const texto = montarServiceWorker(MODELO, [...BUILD, { nome: "sw.js", conteudo: "x" }]);
    expect(texto).toContain(`const ARQUIVOS = ${JSON.stringify(GUARDADOS)};`);
    expect(texto).not.toContain("__ARQUIVOS__");
    expect(texto).not.toContain("__VERSAO__");
    expect(texto).not.toContain(".map\"");
    expect(entraNoCache("assets/a.js.map")).toBe(false);
    expect(entraNoCache("sw.js")).toBe(false);
    expect(entraNoCache("assets/a.js")).toBe(true);
  });

  it("a versão muda com o conteúdo e com o nome, não com a ordem nem com os mapas", () => {
    const base = versaoDosArquivos(BUILD.filter((a) => entraNoCache(a.nome)));
    expect(base).toMatch(/^[0-9a-f]{16}$/);
    expect(montarServiceWorker(MODELO, BUILD)).toContain(`const VERSAO = "${base}";`);
    expect(montarServiceWorker(MODELO, [...BUILD].reverse())).toBe(montarServiceWorker(MODELO, BUILD));
    const outroMapa = BUILD.map((a) => (a.nome.endsWith(".map") ? { ...a, conteudo: "{ }" } : a));
    expect(montarServiceWorker(MODELO, outroMapa)).toBe(montarServiceWorker(MODELO, BUILD));
    const outraPagina = BUILD.map((a) => (a.nome === "index.html" ? { ...a, conteudo: "<html>" } : a));
    expect(montarServiceWorker(MODELO, outraPagina)).not.toBe(montarServiceWorker(MODELO, BUILD));
    const outroNome = BUILD.map((a) => (a.nome === "assets/index-def.css" ? { ...a, nome: "assets/index-xyz.css" } : a));
    expect(versaoDosArquivos(outroNome.filter((a) => entraNoCache(a.nome)))).not.toBe(base);
  });

  it("recusa build sem a página, nome que sai da pasta, repetido, e modelo sem marca", () => {
    expect(() => montarServiceWorker(MODELO, BUILD.filter((a) => a.nome !== "index.html"))).toThrow(
      "o build não tem index.html",
    );
    for (const nome of ["../fora.js", "/raiz.js", "a\\b.js", "a//b.js", "a b.js", "https://x/y.js", ".oculto"]) {
      expect(() => montarServiceWorker(MODELO, [...BUILD, { nome, conteudo: "" }]), nome).toThrow(
        "nome de arquivo do build não aceito",
      );
    }
    expect(() => montarServiceWorker(MODELO, [...BUILD, BUILD[1]!])).toThrow("arquivo do build repetido");
    expect(() => montarServiceWorker("const VERSAO = 1;", BUILD)).toThrow("modelo do service worker sem a marca");
  });

  it("o texto montado não importa script, não usa eval e só cita a própria origem", () => {
    const texto = montarServiceWorker(MODELO, BUILD);
    expect(texto).not.toMatch(/importScripts|\bimport\b|\bexport\b|\beval\b|new Function|skipWaiting|clients\.claim/);
    expect(texto).not.toMatch(/https?:\/\//);
  });
});

// --- o próprio script, rodando com `caches` e `fetch` de mentira ---

const ESCOPO = "https://exemplo.test/persiana-3d/";

interface RespostaFalsa {
  ok: boolean;
  type: string;
  redirected: boolean;
  corpo: string;
}

function resposta(corpo: string, mais: Partial<RespostaFalsa> = {}): RespostaFalsa {
  return { ok: true, type: "basic", redirected: false, corpo, ...mais };
}

interface Evento {
  request?: { url: string; method: string; mode: string };
  espera?: Promise<unknown>;
  resposta?: Promise<RespostaFalsa>;
  waitUntil(p: Promise<unknown>): void;
  respondWith(p: Promise<RespostaFalsa>): void;
}

function evento(request?: Evento["request"]): Evento {
  const e: Evento = {
    waitUntil(p) {
      e.espera = p;
    },
    respondWith(p) {
      e.resposta = p;
    },
  };
  if (request !== undefined) e.request = request;
  return e;
}

interface Bancada {
  caches: Map<string, Map<string, RespostaFalsa>>;
  buscas: { url: string; cache: string | undefined }[];
  /** O que a rede responde; lançar = sem rede. */
  rede: (url: string) => RespostaFalsa | Promise<RespostaFalsa>;
  disparar(tipo: string, e: Evento): void;
  /** Dispara o tempo limite da navegação pendente. */
  estourarLimite(): void;
}

function ligar(arquivos: readonly ArquivoDoBuild[] = BUILD, cachesIniciais: Record<string, Record<string, string>> = {}): Bancada {
  const ouvintes = new Map<string, (e: Evento) => void>();
  const relogios: (() => void)[] = [];
  const b: Bancada = {
    caches: new Map(
      Object.entries(cachesIniciais).map(([nome, itens]) => [
        nome,
        new Map(Object.entries(itens).map(([url, corpo]) => [url, resposta(corpo)])),
      ]),
    ),
    buscas: [],
    rede: (url) => resposta(`rede:${url}`),
    disparar(tipo, e) {
      const ouvinte = ouvintes.get(tipo);
      if (ouvinte === undefined) throw new Error(`sem ouvinte de ${tipo}`);
      ouvinte(e);
    },
    estourarLimite() {
      for (const f of relogios.splice(0)) f();
    },
  };
  class RequestFalsa {
    url: string;
    cache: string | undefined;
    method = "GET";
    constructor(url: string, opcoes?: { cache?: string }) {
      this.url = url;
      this.cache = opcoes?.cache;
    }
  }
  const contexto = {
    self: {
      registration: { scope: ESCOPO },
      addEventListener(tipo: string, ouvinte: (e: Evento) => void) {
        ouvintes.set(tipo, ouvinte);
      },
    },
    caches: {
      open: async (nome: string) => {
        if (!b.caches.has(nome)) b.caches.set(nome, new Map());
        const itens = b.caches.get(nome)!;
        return {
          put: async (url: string, r: RespostaFalsa) => {
            itens.set(url, r);
          },
          match: async (url: string) => itens.get(url),
        };
      },
      keys: async () => [...b.caches.keys()],
      delete: async (nome: string) => b.caches.delete(nome),
    },
    fetch: async (pedido: string | { url: string; cache?: string }) => {
      const url = typeof pedido === "string" ? pedido : pedido.url;
      b.buscas.push({ url, cache: typeof pedido === "string" ? undefined : pedido.cache });
      return b.rede(url);
    },
    Request: RequestFalsa,
    URL,
    setTimeout: (f: () => void) => {
      relogios.push(f);
      return relogios.length;
    },
    clearTimeout: () => undefined,
  };
  runInNewContext(montarServiceWorker(MODELO, arquivos), contexto);
  return b;
}

const VERSAO = versaoDosArquivos(BUILD.filter((a) => entraNoCache(a.nome)));
const CACHE = `persiana-3d:${VERSAO}`;
const pedido = (caminho: string, mode = "no-cors", method = "GET") => ({
  url: caminho.startsWith("http") ? caminho : ESCOPO + caminho,
  method,
  mode,
});

async function instalado(): Promise<Bancada> {
  const b = ligar();
  const e = evento();
  b.disparar("install", e);
  await e.espera;
  b.buscas.length = 0;
  return b;
}

describe("service worker: instalação", () => {
  it("guarda todos os arquivos da lista, buscados na rede sem passar pelo cache HTTP", async () => {
    const b = ligar();
    const e = evento();
    b.disparar("install", e);
    await e.espera;
    expect([...b.caches.keys()]).toEqual([CACHE]);
    expect([...b.caches.get(CACHE)!.keys()].sort()).toEqual(GUARDADOS.map((n) => ESCOPO + n));
    expect(b.buscas.map((x) => x.url).sort()).toEqual(GUARDADOS.map((n) => ESCOPO + n));
    expect(b.buscas.every((x) => x.cache === "reload")).toBe(true);
  });

  it.each([
    ["404", { ok: false }],
    ["resposta de outra origem", { type: "opaque" }],
    ["redirecionamento", { redirected: true }],
  ] as const)("um arquivo com %s: a instalação falha e nada é guardado", async (_nome, defeito) => {
    const b = ligar();
    b.rede = (url) => resposta("x", url.endsWith(".wasm") ? defeito : {});
    const e = evento();
    b.disparar("install", e);
    await expect(e.espera).rejects.toThrow("arquivo do build indisponível");
    expect(b.caches.size).toBe(0);
  });

  it("sem rede: a instalação falha e nada é guardado", async () => {
    const b = ligar();
    b.rede = () => {
      throw new TypeError("sem rede");
    };
    const e = evento();
    b.disparar("install", e);
    await expect(e.espera).rejects.toThrow("sem rede");
    expect(b.caches.size).toBe(0);
  });
});

describe("service worker: ativação", () => {
  it("apaga os caches antigos da aplicação e só eles", async () => {
    const b = ligar(BUILD, {
      "persiana-3d:velha": { a: "1" },
      "persiana-3d:mais-velha": { a: "1" },
      [CACHE]: { a: "1" },
      "outra-pagina:v1": { a: "1" },
      "persiana": { a: "1" },
    });
    const e = evento();
    b.disparar("activate", e);
    await e.espera;
    expect([...b.caches.keys()].sort()).toEqual([CACHE, "outra-pagina:v1", "persiana"].sort());
  });
});

describe("service worker: pedidos", () => {
  it("navegação com rede: a página vem da rede", async () => {
    const b = await instalado();
    const e = evento(pedido("", "navigate"));
    b.disparar("fetch", e);
    expect((await e.resposta)!.corpo).toBe(`rede:${ESCOPO}`);
  });

  it("navegação sem rede: a página guardada, para a pasta e para index.html", async () => {
    const b = await instalado();
    b.rede = () => {
      throw new TypeError("sem rede");
    };
    for (const caminho of ["", "index.html"]) {
      const e = evento(pedido(caminho, "navigate"));
      b.disparar("fetch", e);
      expect((await e.resposta)!.corpo).toBe(`rede:${ESCOPO}index.html`);
    }
  });

  it("navegação com a rede respondendo erro: a página guardada", async () => {
    const b = await instalado();
    b.rede = () => resposta("erro 503", { ok: false });
    const e = evento(pedido("", "navigate"));
    b.disparar("fetch", e);
    expect((await e.resposta)!.corpo).toBe(`rede:${ESCOPO}index.html`);
  });

  it("navegação com a rede parada: passado o limite, a página guardada", async () => {
    const b = await instalado();
    b.rede = () => new Promise<RespostaFalsa>(() => undefined);
    const e = evento(pedido("", "navigate"));
    b.disparar("fetch", e);
    await Promise.resolve();
    b.estourarLimite();
    expect((await e.resposta)!.corpo).toBe(`rede:${ESCOPO}index.html`);
  });

  it("arquivo da lista: o guardado, sem ir à rede", async () => {
    const b = await instalado();
    b.rede = () => {
      throw new TypeError("sem rede");
    };
    for (const nome of GUARDADOS.filter((n) => n !== "index.html")) {
      const e = evento(pedido(nome));
      b.disparar("fetch", e);
      expect((await e.resposta)!.corpo, nome).toBe(`rede:${ESCOPO}${nome}`);
    }
    expect(b.buscas).toEqual([]);
  });

  it("arquivo da lista que sumiu do cache: vai à rede", async () => {
    const b = await instalado();
    b.caches.get(CACHE)!.delete(`${ESCOPO}assets/index-def.css`);
    b.rede = () => resposta("da rede agora");
    const e = evento(pedido("assets/index-def.css"));
    b.disparar("fetch", e);
    expect((await e.resposta)!.corpo).toBe("da rede agora");
  });

  it.each([
    ["não é GET", pedido("assets/index-abc.js", "cors", "POST")],
    ["outra origem", pedido("https://outro.test/persiana-3d/assets/index-abc.js")],
    ["mesma origem, fora da pasta", pedido("https://exemplo.test/outro-projeto/assets/index-abc.js")],
    ["mesma origem, pasta de nome parecido", pedido("https://exemplo.test/persiana-3d-2/index.html", "navigate")],
    ["arquivo fora da lista", pedido("assets/index-abc.js.map")],
    ["arquivo da lista com consulta", pedido("assets/index-abc.js?x=1")],
    ["navegação para outro endereço da pasta", pedido("outra.html", "navigate")],
  ])("%s: o service worker não responde", async (_nome, request) => {
    const b = await instalado();
    const e = evento(request);
    b.disparar("fetch", e);
    expect(e.resposta).toBeUndefined();
    expect(b.buscas).toEqual([]);
  });

  it("nada é guardado em tempo de uso", async () => {
    const b = await instalado();
    const antes = [...b.caches.get(CACHE)!.keys()].sort();
    for (const [caminho, modo] of [["", "navigate"], ["assets/index-abc.js", "no-cors"]] as const) {
      const e = evento(pedido(caminho, modo));
      b.disparar("fetch", e);
      await e.resposta;
    }
    expect([...b.caches.get(CACHE)!.keys()].sort()).toEqual(antes);
    expect([...b.caches.keys()]).toEqual([CACHE]);
  });
});
