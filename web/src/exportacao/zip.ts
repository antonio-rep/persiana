/**
 * Gravador de zip sem compressão (método 0, "armazenado") e sem zip64, pelo
 * APPNOTE.TXT da PKWARE: cabeçalho local + dados de cada arquivo, diretório
 * central e registro de fim do diretório. Ver D57.
 */

export interface ArquivoDoZip {
  /** Caminho dentro do zip, com `/` entre pastas: ver `nomeNoZipValido`. */
  nome: string;
  bytes: Uint8Array;
}

const ASSINATURA_LOCAL = 0x04034b50;
const ASSINATURA_CENTRAL = 0x02014b50;
const ASSINATURA_FIM = 0x06054b50;
const CABECALHO_LOCAL = 30;
const CABECALHO_CENTRAL = 46;
const REGISTRO_DE_FIM = 22;
/** Versão 2.0: a mínima para pastas no caminho. */
const VERSAO = 20;
/** Bit 11: o nome está em UTF-8. */
const NOME_EM_UTF8 = 0x0800;
/** Sem zip64, contagens cabem em 16 bits e tamanhos e posições em 32. */
const MAX_ARQUIVOS = 0xffff;
const MAX_BYTES = 0xffffffff;

/** Pastas e nome só com minúsculas sem acento, dígitos, `_` e `-`; uma extensão. */
const NOME_VALIDO = /^(?:[a-z0-9_-]{1,60}\/){0,4}[a-z0-9_-]{1,60}\.[a-z0-9]{1,8}$/;

/**
 * Caminho que não sai da pasta onde o zip é aberto em nenhum sistema: sem
 * `..`, sem barra inicial, sem barra invertida, sem letra de unidade.
 */
export function nomeNoZipValido(nome: string): boolean {
  return NOME_VALIDO.test(nome);
}

let tabelaDoCrc: Uint32Array | undefined;

function tabela(): Uint32Array {
  if (tabelaDoCrc === undefined) {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    tabelaDoCrc = t;
  }
  return tabelaDoCrc;
}

/** CRC-32 do zip (polinômio 0xEDB88320 refletido), como inteiro sem sinal. */
export function crc32(bytes: Uint8Array): number {
  const t = tabela();
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Data e hora no formato do MS-DOS que o zip usa: hora local, de 2 em 2
 * segundos, anos de 1980 a 2107. Fora disso, lança.
 */
export function dataDoDos(data: Date): { hora: number; dia: number } {
  const ano = data.getFullYear();
  if (!Number.isFinite(ano) || ano < 1980 || ano > 2107) {
    throw new Error("data fora do que o zip representa (1980 a 2107)");
  }
  return {
    hora: (data.getHours() << 11) | (data.getMinutes() << 5) | (data.getSeconds() >> 1),
    dia: ((ano - 1980) << 9) | ((data.getMonth() + 1) << 5) | data.getDate(),
  };
}

/**
 * Monta o zip com os arquivos na ordem dada, todos com a mesma data. Lança se
 * não houver arquivo, se um nome não for seguro ou se repetir, ou se o zip
 * passar dos limites sem zip64.
 */
export function gravarZip(arquivos: readonly ArquivoDoZip[], data: Date): Uint8Array<ArrayBuffer> {
  if (arquivos.length === 0) throw new Error("zip sem arquivos");
  if (arquivos.length > MAX_ARQUIVOS) throw new Error("arquivos demais para um zip sem zip64");
  const { hora, dia } = dataDoDos(data);
  const codificador = new TextEncoder();
  const vistos = new Set<string>();
  const nomes: Uint8Array[] = [];
  let tamanhoDosLocais = 0;
  let tamanhoDoDiretorio = 0;
  for (const arquivo of arquivos) {
    if (!nomeNoZipValido(arquivo.nome)) {
      throw new Error("nome de arquivo inválido para o zip");
    }
    if (vistos.has(arquivo.nome)) {
      throw new Error(`nome repetido no zip: ${arquivo.nome}`);
    }
    vistos.add(arquivo.nome);
    const nome = codificador.encode(arquivo.nome);
    nomes.push(nome);
    tamanhoDosLocais += CABECALHO_LOCAL + nome.length + arquivo.bytes.length;
    tamanhoDoDiretorio += CABECALHO_CENTRAL + nome.length;
  }
  const total = tamanhoDosLocais + tamanhoDoDiretorio + REGISTRO_DE_FIM;
  if (total > MAX_BYTES) throw new Error("zip grande demais sem zip64");

  const saida = new Uint8Array(total);
  const vista = new DataView(saida.buffer);
  const posicoes: number[] = [];
  const crcs: number[] = [];
  let p = 0;
  arquivos.forEach((arquivo, i) => {
    const nome = nomes[i]!;
    const crc = crc32(arquivo.bytes);
    posicoes.push(p);
    crcs.push(crc);
    vista.setUint32(p, ASSINATURA_LOCAL, true);
    vista.setUint16(p + 4, VERSAO, true);
    vista.setUint16(p + 6, NOME_EM_UTF8, true);
    vista.setUint16(p + 8, 0, true); // método: armazenado
    vista.setUint16(p + 10, hora, true);
    vista.setUint16(p + 12, dia, true);
    vista.setUint32(p + 14, crc, true);
    vista.setUint32(p + 18, arquivo.bytes.length, true);
    vista.setUint32(p + 22, arquivo.bytes.length, true);
    vista.setUint16(p + 26, nome.length, true);
    vista.setUint16(p + 28, 0, true); // sem campo extra
    saida.set(nome, p + CABECALHO_LOCAL);
    saida.set(arquivo.bytes, p + CABECALHO_LOCAL + nome.length);
    p += CABECALHO_LOCAL + nome.length + arquivo.bytes.length;
  });

  const inicioDoDiretorio = p;
  arquivos.forEach((arquivo, i) => {
    const nome = nomes[i]!;
    vista.setUint32(p, ASSINATURA_CENTRAL, true);
    vista.setUint16(p + 4, VERSAO, true); // feito por: MS-DOS, 2.0
    vista.setUint16(p + 6, VERSAO, true);
    vista.setUint16(p + 8, NOME_EM_UTF8, true);
    vista.setUint16(p + 10, 0, true);
    vista.setUint16(p + 12, hora, true);
    vista.setUint16(p + 14, dia, true);
    vista.setUint32(p + 16, crcs[i]!, true);
    vista.setUint32(p + 20, arquivo.bytes.length, true);
    vista.setUint32(p + 24, arquivo.bytes.length, true);
    vista.setUint16(p + 28, nome.length, true);
    // extra, comentário, disco, atributos internos e externos: zero
    vista.setUint32(p + 42, posicoes[i]!, true);
    saida.set(nome, p + CABECALHO_CENTRAL);
    p += CABECALHO_CENTRAL + nome.length;
  });

  vista.setUint32(p, ASSINATURA_FIM, true);
  // números de disco: zero
  vista.setUint16(p + 8, arquivos.length, true);
  vista.setUint16(p + 10, arquivos.length, true);
  vista.setUint32(p + 12, tamanhoDoDiretorio, true);
  vista.setUint32(p + 16, inicioDoDiretorio, true);
  // comentário: tamanho zero
  return saida;
}
