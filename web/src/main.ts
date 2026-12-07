import { VERSAO_ESQUEMA } from "./nucleo/versao";

const raiz = document.querySelector<HTMLElement>("#app");
if (raiz === null) {
  throw new Error("elemento #app ausente em index.html");
}
raiz.textContent = `Persiana 3D — esquema ${VERSAO_ESQUEMA}`;
