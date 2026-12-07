import { describe, expect, it } from "vitest";
import { CONFIG_PADRAO } from "../nucleo/config-padrao";
import { lerProjetoDeBytes, recusaPorTamanho, textoDoProjeto } from "../nucleo/projeto";
import type { ErroDeConfig } from "../nucleo/validacao";
import {
  textoDaRecusaDoArquivo,
  textoDoArquivoAberto,
  textoDoGuardadoInvalido,
} from "./avisos-de-projeto";

function errosDe(texto: string): ErroDeConfig[] {
  const r = lerProjetoDeBytes(new TextEncoder().encode(texto));
  if (r.ok) throw new Error("era para recusar");
  return r.erros;
}

const BASE = textoDoProjeto(CONFIG_PADRAO);
const INICIO = "Arquivo não aberto, nada mudou. ";

describe("textoDaRecusaDoArquivo", () => {
  it.each([
    ["não é JSON", "{", "O arquivo não é um JSON válido."],
    ["não é objeto", "[]", "A configuração deve ser um objeto com as seções da persiana."],
    [
      "versão nova",
      BASE.replace('"esquema": 1', '"esquema": 7'),
      "Versão do arquivo não suportada. Esta aplicação abre até a versão 1.",
    ],
  ])("erro do arquivo todo: %s", (_nome, texto, esperado) => {
    expect(textoDaRecusaDoArquivo(errosDe(texto))).toBe(INICIO + esperado);
  });

  it("tamanho", () => {
    const r = recusaPorTamanho();
    if (r.ok) throw new Error("era para recusar");
    expect(textoDaRecusaDoArquivo(r.erros)).toBe(
      `${INICIO}Arquivo grande demais para ser um projeto (limite de 100000 bytes).`,
    );
  });

  it("um campo fora do limite: rótulo do formulário e intervalo", () => {
    const texto = BASE.replace('"largura": 2330', '"largura": 99999');
    expect(textoDaRecusaDoArquivo(errosDe(texto))).toBe(
      `${INICIO}Largura (Vão da janela) está fora do intervalo (200 a 6000 mm).`,
    );
  });

  it.each([
    ["não é número", '"cabos": 3', '"cabos": "3"', "Cabos guia (Vão da janela) não é um número."],
    ["não é inteiro", '"cabos": 3', '"cabos": 2.5', "Cabos guia (Vão da janela) deve ser um número inteiro."],
  ])("um campo: %s", (_nome, de, para, esperado) => {
    const texto = BASE.replace(de, para);
    expect(texto).not.toBe(BASE);
    expect(textoDaRecusaDoArquivo(errosDe(texto))).toBe(INICIO + esperado);
  });

  it("campo que falta", () => {
    const dados = JSON.parse(BASE) as Record<string, Record<string, unknown>>;
    delete dados["vento"]!["pressao_pa"];
    expect(textoDaRecusaDoArquivo(errosDe(JSON.stringify(dados)))).toMatch(
      /^Arquivo não aberto, nada mudou\. Falta .+ \(Vento\)\.$/,
    );
  });

  it("nome inválido não repete o nome que veio no arquivo", () => {
    const texto = BASE.replace('"nome": "janela_233x144"', '"nome": "../../<script>"');
    const recusa = textoDaRecusaDoArquivo(errosDe(texto));
    expect(recusa).toBe(
      `${INICIO}O nome do projeto falta ou tem espaço, ponto ou caractere de caminho.`,
    );
    expect(recusa).not.toContain("script");
  });

  it("vários campos: conta e mostra o primeiro", () => {
    const dados = JSON.parse(BASE) as Record<string, unknown>;
    delete dados["vao"];
    const recusa = textoDaRecusaDoArquivo(errosDe(JSON.stringify(dados)));
    expect(recusa).toBe(
      `${INICIO}4 campos com problema; o primeiro: falta Largura (Vão da janela).`,
    );
  });

  it("erro do arquivo todo vem antes de erro de campo", () => {
    const texto = BASE.replace('"esquema": 1', '"esquema": 7').replace('"largura": 2330', '"largura": 1');
    expect(textoDaRecusaDoArquivo(errosDe(texto))).toContain("Versão do arquivo não suportada");
  });

  it("nenhum texto do arquivo aparece na recusa", () => {
    const marca = "MARCA_DO_ARQUIVO";
    const dados = JSON.parse(BASE) as Record<string, unknown>;
    dados["nome"] = `${marca} com espaço`;
    dados["vao"] = { largura: marca, altura: [marca], [marca]: 1 };
    dados[marca] = marca;
    expect(textoDaRecusaDoArquivo(errosDe(JSON.stringify(dados)))).not.toContain(marca);
  });

  it("lista vazia não quebra", () => {
    expect(textoDaRecusaDoArquivo([])).toBe(`${INICIO}Conteúdo inválido.`);
  });
});

describe("textoDoArquivoAberto", () => {
  it("sem ignorados", () => {
    expect(textoDoArquivoAberto([])).toBe("Projeto aberto.");
  });

  it("conta os ignorados sem repetir os nomes que vieram no arquivo", () => {
    expect(textoDoArquivoAberto(["<b>x</b>"])).toBe(
      "Projeto aberto. 1 item desconhecido do arquivo foi ignorado.",
    );
    expect(textoDoArquivoAberto(["a", "b.c"])).toBe(
      "Projeto aberto. 2 itens desconhecidos do arquivo foram ignorados.",
    );
  });
});

describe("textoDoGuardadoInvalido", () => {
  it("diz que abriu o exemplo e por quê", () => {
    expect(textoDoGuardadoInvalido(errosDe("{"))).toBe(
      "O projeto guardado neste navegador não pôde ser lido; aberto o exemplo. O arquivo não é um JSON válido.",
    );
  });
});
