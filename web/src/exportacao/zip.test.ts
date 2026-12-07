import { crc32 as crcDoNode } from "node:zlib";
import { describe, expect, it } from "vitest";
import { crc32, dataDoDos, gravarZip, nomeNoZipValido } from "./zip";
import type { ArquivoDoZip } from "./zip";

const DATA = new Date(2026, 11, 7, 14, 35, 58);

interface Lido {
  nome: string;
  bytes: Uint8Array;
  crc: number;
  metodo: number;
  hora: number;
  dia: number;
}

/** Leitor mínimo, escrito à parte do gravador: segue o diretório central até os dados. */
function lerZip(zip: Uint8Array): Lido[] {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const fim = zip.length - 22;
  expect(v.getUint32(fim, true)).toBe(0x06054b50);
  expect(v.getUint16(fim + 4, true)).toBe(0);
  expect(v.getUint16(fim + 6, true)).toBe(0);
  const quantos = v.getUint16(fim + 10, true);
  expect(v.getUint16(fim + 8, true)).toBe(quantos);
  const tamanhoDoDiretorio = v.getUint32(fim + 12, true);
  let p = v.getUint32(fim + 16, true);
  expect(p + tamanhoDoDiretorio).toBe(fim);
  expect(v.getUint16(fim + 20, true)).toBe(0);
  const texto = new TextDecoder("utf-8", { fatal: true });
  const lidos: Lido[] = [];
  let esperadoLocal = 0;
  for (let i = 0; i < quantos; i++) {
    expect(v.getUint32(p, true)).toBe(0x02014b50);
    const sinais = v.getUint16(p + 8, true);
    const metodo = v.getUint16(p + 10, true);
    const hora = v.getUint16(p + 12, true);
    const dia = v.getUint16(p + 14, true);
    const crc = v.getUint32(p + 16, true);
    const comprimido = v.getUint32(p + 20, true);
    const tamanho = v.getUint32(p + 24, true);
    const nomeLen = v.getUint16(p + 28, true);
    expect(v.getUint16(p + 30, true)).toBe(0);
    expect(v.getUint16(p + 32, true)).toBe(0);
    const local = v.getUint32(p + 42, true);
    const nome = texto.decode(zip.subarray(p + 46, p + 46 + nomeLen));
    expect(sinais).toBe(0x0800);
    expect(comprimido).toBe(tamanho);
    // cabeçalho local repete o central
    expect(local).toBe(esperadoLocal);
    expect(v.getUint32(local, true)).toBe(0x04034b50);
    expect(v.getUint16(local + 6, true)).toBe(sinais);
    expect(v.getUint16(local + 8, true)).toBe(metodo);
    expect(v.getUint16(local + 10, true)).toBe(hora);
    expect(v.getUint16(local + 12, true)).toBe(dia);
    expect(v.getUint32(local + 14, true)).toBe(crc);
    expect(v.getUint32(local + 18, true)).toBe(tamanho);
    expect(v.getUint32(local + 22, true)).toBe(tamanho);
    expect(v.getUint16(local + 26, true)).toBe(nomeLen);
    expect(v.getUint16(local + 28, true)).toBe(0);
    expect(texto.decode(zip.subarray(local + 30, local + 30 + nomeLen))).toBe(nome);
    const inicio = local + 30 + nomeLen;
    lidos.push({ nome, bytes: zip.slice(inicio, inicio + tamanho), crc, metodo, hora, dia });
    esperadoLocal = inicio + tamanho;
    p += 46 + nomeLen;
  }
  expect(p).toBe(fim);
  expect(esperadoLocal).toBe(v.getUint32(fim + 16, true));
  return lidos;
}

function bytesDeTeste(n: number, semente: number): Uint8Array {
  const b = new Uint8Array(n);
  let x = semente >>> 0;
  for (let i = 0; i < n; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    b[i] = x >>> 24;
  }
  return b;
}

describe("crc32", () => {
  it("valor de conferência do CRC-32: 0xCBF43926 para \"123456789\"", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("vazio dá zero", () => {
    expect(crc32(new Uint8Array(0))).toBe(0);
  });

  it("igual ao do node:zlib em blocos variados", () => {
    for (const n of [1, 2, 255, 256, 1000, 70_000]) {
      const b = bytesDeTeste(n, n);
      expect(crc32(b)).toBe(crcDoNode(b));
    }
  });
});

describe("dataDoDos", () => {
  it("empacota data e hora locais, de 2 em 2 segundos", () => {
    const { hora, dia } = dataDoDos(DATA);
    expect(dia).toBe(((2026 - 1980) << 9) | (12 << 5) | 7);
    expect(hora).toBe((14 << 11) | (35 << 5) | 29);
  });

  it("recusa ano fora de 1980 a 2107 e data inválida", () => {
    expect(() => dataDoDos(new Date(1979, 11, 31))).toThrow("data fora");
    expect(() => dataDoDos(new Date(2108, 0, 1))).toThrow("data fora");
    expect(() => dataDoDos(new Date(Number.NaN))).toThrow("data fora");
    expect(() => dataDoDos(new Date(1980, 0, 1))).not.toThrow();
    expect(() => dataDoDos(new Date(2107, 11, 31))).not.toThrow();
  });
});

describe("nomeNoZipValido", () => {
  it.each(["ponteira.stl", "stl/travessa_1.stl", "gabaritos/guia_furo_aba.stl", "lista_pecas.md", "a/b/c/d/e-1.txt"])(
    "aceita %s",
    (nome) => {
      expect(nomeNoZipValido(nome)).toBe(true);
    },
  );

  it.each([
    "",
    "/ponteira.stl",
    "../ponteira.stl",
    "stl/../../ponteira.stl",
    "stl\\ponteira.stl",
    "C:/ponteira.stl",
    "stl//ponteira.stl",
    "stl/",
    "stl/ponteira",
    "stl/.oculto",
    "stl/ponteira.stl.exe",
    "Ponteira.stl",
    "peça.stl",
    "stl/pon teira.stl",
    "stl/ponteira.stl\n",
    "a/b/c/d/e/f.txt",
    `${"a".repeat(61)}.stl`,
  ])("recusa %j", (nome) => {
    expect(nomeNoZipValido(nome)).toBe(false);
  });
});

describe("gravarZip", () => {
  const arquivos: ArquivoDoZip[] = [
    { nome: "stl/ponteira.stl", bytes: bytesDeTeste(1234, 1) },
    { nome: "stl/travessa_1.stl", bytes: bytesDeTeste(70_001, 2) },
    { nome: "gabaritos/calco_dilatacao.stl", bytes: new Uint8Array(0) },
    { nome: "lista_pecas.md", bytes: new TextEncoder().encode("# Peças\n") },
  ];

  it("lido de volta: mesmos nomes, na ordem, mesmos bytes, sem compressão", () => {
    const lidos = lerZip(gravarZip(arquivos, DATA));
    expect(lidos.map((l) => l.nome)).toEqual(arquivos.map((a) => a.nome));
    lidos.forEach((lido, i) => {
      expect(lido.metodo).toBe(0);
      expect(lido.bytes).toEqual(arquivos[i]!.bytes);
    });
  });

  it("o CRC gravado é o que o node:zlib calcula dos dados", () => {
    for (const lido of lerZip(gravarZip(arquivos, DATA))) {
      expect(lido.crc).toBe(crcDoNode(lido.bytes));
    }
  });

  it("todos os arquivos levam a data pedida", () => {
    const esperado = dataDoDos(DATA);
    for (const lido of lerZip(gravarZip(arquivos, DATA))) {
      expect({ hora: lido.hora, dia: lido.dia }).toEqual(esperado);
    }
  });

  it("tamanho: 30 + nome + dados e 46 + nome por arquivo, mais 22", () => {
    const soma = arquivos.reduce((s, a) => s + 76 + 2 * a.nome.length + a.bytes.length, 22);
    expect(gravarZip(arquivos, DATA).length).toBe(soma);
  });

  it("mesma entrada, mesmo zip, byte a byte", () => {
    expect(gravarZip(arquivos, DATA)).toEqual(gravarZip(arquivos, DATA));
  });

  it("não altera nem guarda os bytes recebidos", () => {
    const bytes = bytesDeTeste(100, 9);
    const copia = bytes.slice();
    const zip = gravarZip([{ nome: "a.stl", bytes }], DATA);
    expect(bytes).toEqual(copia);
    bytes.fill(0);
    expect(lerZip(zip)[0]!.bytes).toEqual(copia);
  });

  it("aceita vista sobre parte de um buffer maior", () => {
    const grande = bytesDeTeste(300, 5);
    const parte = grande.subarray(100, 200);
    const lido = lerZip(gravarZip([{ nome: "a.stl", bytes: parte }], DATA))[0]!;
    expect(lido.bytes).toEqual(grande.slice(100, 200));
  });

  it("recusa lista vazia, nome inseguro e nome repetido", () => {
    expect(() => gravarZip([], DATA)).toThrow("zip sem arquivos");
    expect(() => gravarZip([{ nome: "../a.stl", bytes: new Uint8Array(1) }], DATA)).toThrow(
      "nome de arquivo inválido",
    );
    expect(() =>
      gravarZip(
        [
          { nome: "stl/a.stl", bytes: new Uint8Array(1) },
          { nome: "stl/a.stl", bytes: new Uint8Array(2) },
        ],
        DATA,
      ),
    ).toThrow("nome repetido no zip: stl/a.stl");
  });

  it("recusa mais de 65 535 arquivos", () => {
    const vazio = new Uint8Array(0);
    const muitos = Array.from({ length: 65_536 }, (_, i) => ({ nome: `a/${i}.stl`, bytes: vazio }));
    expect(() => gravarZip(muitos, DATA)).toThrow("arquivos demais");
  });

  it("recusa data que o zip não representa", () => {
    expect(() => gravarZip(arquivos, new Date(1970, 0, 1))).toThrow("data fora");
  });
});
