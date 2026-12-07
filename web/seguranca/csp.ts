/**
 * Content Security Policy da aplicação, injetada em <meta> no build.
 *
 * A hospedagem (GitHub Pages) não permite cabeçalhos próprios, por isso a
 * política vai em <meta>. Limites conhecidos desse meio (ver docs/DECISOES.md):
 * `frame-ancestors`, `sandbox` e `report-uri` são ignorados em <meta>, e em
 * navegadores atuais o Web Worker toma a política do cabeçalho do próprio
 * script, não a da página.
 */
export const DIRETIVAS_CSP: Readonly<Record<string, readonly string[]>> = {
  // Tudo que não for liberado abaixo é proibido.
  "default-src": ["'none'"],
  // 'wasm-unsafe-eval' libera só compilar WebAssembly (Manifold); eval() e
  // new Function() continuam bloqueados.
  "script-src": ["'self'", "'wasm-unsafe-eval'"],
  "worker-src": ["'self'"],
  "style-src": ["'self'"],
  "img-src": ["'self'"],
  "font-src": ["'self'"],
  // O worker busca o manifold.wasm na mesma origem.
  "connect-src": ["'self'"],
  "base-uri": ["'none'"],
  "form-action": ["'none'"],
};

export function montarCsp(
  diretivas: Readonly<Record<string, readonly string[]>> = DIRETIVAS_CSP,
): string {
  const partes: string[] = [];
  for (const [nome, fontes] of Object.entries(diretivas)) {
    if (!/^[a-z-]+$/.test(nome)) {
      throw new Error(`diretiva de CSP inválida: ${nome}`);
    }
    if (fontes.length === 0) {
      throw new Error(`diretiva de CSP sem fontes: ${nome}`);
    }
    for (const fonte of fontes) {
      // ';' e ',' separam diretivas e políticas; aspas duplas fechariam o atributo.
      if (fonte === "" || /[;,"\s<>]/.test(fonte)) {
        throw new Error(`fonte de CSP inválida em ${nome}: ${fonte}`);
      }
    }
    partes.push(`${nome} ${fontes.join(" ")}`);
  }
  return partes.join("; ");
}
