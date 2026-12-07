/**
 * Nome de arquivo seguro para download: só letras sem acento, dígitos, `_` e
 * `-`, com a extensão pedida. Nunca devolve caminho, ponto inicial ou nome vazio.
 */
export function nomeDeArquivo(base: string, extensao: string): string {
  if (!/^[a-z0-9]{1,8}$/.test(extensao)) {
    throw new Error("extensão de arquivo inválida");
  }
  const limpo = base
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
  return `${limpo === "" ? "peca" : limpo}.${extensao}`;
}

/**
 * Entrega `bytes` ao usuário como download. Tudo acontece no navegador: o
 * conteúdo vira um endereço `blob:` local, que é revogado em seguida.
 */
export function baixar(
  bytes: Uint8Array<ArrayBuffer>,
  nome: string,
  tipo: string,
): void {
  const url = URL.createObjectURL(new Blob([bytes], { type: tipo }));
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  link.rel = "noopener";
  link.hidden = true;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    // O download já foi iniciado com o conteúdo do blob; revogar no próximo
    // ciclo libera a memória sem interromper.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
