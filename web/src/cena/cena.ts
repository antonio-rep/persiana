import {
  AmbientLight,
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { malhaValida } from "../geometria/malha";
import type { MalhaIndexada } from "../geometria/malha";
import {
  FOV_VERTICAL_GRAUS,
  VISTAS,
  girar,
  posicionar,
  vistaAtual,
} from "./enquadramento";
import type { Caixa, NomeDaVista, Vetor, Vista } from "./enquadramento";

/** Vista com nome, ou "enquadrar": mesma direção, peça inteira no visor. */
export type ComandoDeVista = NomeDaVista | "enquadrar";

export interface Cena {
  /**
   * Troca a peça mostrada. A primeira é enquadrada em perspectiva; nas
   * seguintes a câmera mantém a direção e o zoom que o usuário escolheu.
   */
  mostrar(malha: MalhaIndexada): void;
  /** Leva a câmera a uma vista. Sem peça na cena, não faz nada. */
  verDe(comando: ComandoDeVista): void;
  /** Libera GPU, observadores e eventos. */
  encerrar(): void;
}

const COR_FUNDO = 0xf2f1ee;
const COR_PECA = 0x3d7ea6;

const BOTOES: readonly (readonly [ComandoDeVista, string, string])[] = [
  ["enquadrar", "Enquadrar", "Mostra a peça inteira, sem mudar o lado de onde se olha"],
  ["perspectiva", "Perspectiva", "Vista inclinada, de frente, da direita e de cima"],
  ["frente", "Frente", "Vista de frente"],
  ["lado", "Lado", "Vista de lado"],
  ["cima", "Cima", "Vista de cima"],
];

/** Passo do giro por teclado, em graus, e fator de cada toque em + ou -. */
const PASSO_DO_GIRO = 15;
const FATOR_DO_ZOOM = 0.8;

const trio = (v: Vector3): Vetor => [v.x, v.y, v.z];

/**
 * Visualizador 3D dentro de `recipiente`. Z para cima, como na impressão.
 * Desenha só quando algo muda (câmera, peça ou tamanho), sem laço contínuo.
 * As contas da câmera estão em enquadramento.ts (D37).
 *
 * Lança se o navegador não fornecer WebGL; quem chama mostra o aviso.
 */
export function criarCena(recipiente: HTMLElement): Cena {
  const renderizador = new WebGLRenderer({ antialias: true });
  renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const tela = renderizador.domElement;
  tela.tabIndex = 0;
  tela.setAttribute("role", "application");
  tela.setAttribute("aria-roledescription", "vista 3D");
  tela.setAttribute(
    "aria-label",
    "Vista 3D da peça. Arraste para girar. Setas giram, mais e menos aproximam e afastam, Home enquadra.",
  );

  const vistas = document.createElement("div");
  vistas.className = "vistas";
  vistas.setAttribute("role", "group");
  vistas.setAttribute("aria-label", "Vistas da câmera");
  const botoes = BOTOES.map(([comando, texto, dica]) => {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.dataset["vista"] = comando;
    botao.textContent = texto;
    botao.title = dica;
    botao.disabled = true;
    vistas.append(botao);
    return botao;
  });
  recipiente.replaceChildren(tela, vistas);

  const cena = new Scene();
  cena.background = new Color(COR_FUNDO);

  const camera = new PerspectiveCamera(FOV_VERTICAL_GRAUS, 1, 0.1, 10_000);
  camera.up.set(0, 0, 1);

  cena.add(new AmbientLight(0xffffff, 1.1));
  const luz = new DirectionalLight(0xffffff, 2.2);
  cena.add(luz);

  const material = new MeshStandardMaterial({
    color: COR_PECA,
    roughness: 0.75,
    metalness: 0,
    // Faces planas: não depende de normais por vértice, que a malha não traz.
    flatShading: true,
  });
  let objeto: Mesh<BufferGeometry, MeshStandardMaterial> | undefined;

  const controles = new OrbitControls(camera, renderizador.domElement);

  let pedido = 0;
  const desenhar = (): void => {
    if (pedido !== 0) return;
    pedido = requestAnimationFrame(() => {
      pedido = 0;
      // A luz acompanha a câmera: a peça nunca fica toda na sombra.
      luz.position.copy(camera.position);
      renderizador.render(cena, camera);
    });
  };
  controles.addEventListener("change", desenhar);

  const ajustarTamanho = (): void => {
    const largura = Math.max(1, recipiente.clientWidth);
    const altura = Math.max(1, recipiente.clientHeight);
    renderizador.setSize(largura, altura, false);
    camera.aspect = largura / altura;
    camera.updateProjectionMatrix();
    desenhar();
  };
  const observador = new ResizeObserver(ajustarTamanho);
  observador.observe(recipiente);
  ajustarTamanho();

  /** Caixa envolvente da peça na cena; indefinida enquanto não há peça. */
  let volume: Caixa | undefined;

  /** Põe a câmera olhando o centro da peça, na vista pedida, e ajusta os limites. */
  const olhar = (alvo: Caixa, vista: Vista): void => {
    const pose = posicionar(alvo, vista, camera.fov, camera.aspect);
    camera.position.set(...pose.posicao);
    camera.near = pose.perto;
    camera.far = pose.longe;
    camera.updateProjectionMatrix();
    controles.target.set(...pose.alvo);
    controles.minDistance = pose.distanciaMin;
    controles.maxDistance = pose.distanciaMax;
    controles.update();
    desenhar();
  };

  const vistaDaCamera = (referencia: Caixa): Vista =>
    vistaAtual(trio(camera.position), trio(controles.target), referencia, camera.fov, camera.aspect);

  const verDe = (comando: ComandoDeVista): void => {
    if (volume === undefined) return;
    const direcao = comando === "enquadrar" ? vistaDaCamera(volume).direcao : VISTAS[comando];
    olhar(volume, { direcao, zoom: 1 });
  };

  /**
   * Giro e zoom por teclado, em torno do alvo atual (que o usuário pode ter
   * deslocado), dentro dos limites de distância da peça.
   */
  const mover = (azimute: number, polar: number, fator: number): void => {
    if (volume === undefined) return;
    const alvo = controles.target;
    const atual = camera.position.distanceTo(alvo);
    if (!(atual > 0)) return;
    const direcao = girar(trio(camera.position.clone().sub(alvo)), azimute, polar);
    const distancia = Math.min(
      controles.maxDistance,
      Math.max(controles.minDistance, atual * fator),
    );
    camera.position.set(
      alvo.x + direcao[0] * distancia,
      alvo.y + direcao[1] * distancia,
      alvo.z + direcao[2] * distancia,
    );
    controles.update();
    desenhar();
  };

  const aoTeclar = (evento: KeyboardEvent): void => {
    if (evento.altKey || evento.ctrlKey || evento.metaKey) return;
    switch (evento.key) {
      case "ArrowLeft":
        mover(-PASSO_DO_GIRO, 0, 1);
        break;
      case "ArrowRight":
        mover(PASSO_DO_GIRO, 0, 1);
        break;
      case "ArrowUp":
        mover(0, -PASSO_DO_GIRO, 1);
        break;
      case "ArrowDown":
        mover(0, PASSO_DO_GIRO, 1);
        break;
      case "+":
      case "=":
        mover(0, 0, FATOR_DO_ZOOM);
        break;
      case "-":
      case "_":
        mover(0, 0, 1 / FATOR_DO_ZOOM);
        break;
      case "Home":
        verDe("enquadrar");
        break;
      default:
        // Outras teclas seguem para a página (Tab, atalhos do navegador).
        return;
    }
    evento.preventDefault();
  };
  tela.addEventListener("keydown", aoTeclar);

  const aoClicarVista = (evento: Event): void => {
    const alvo = evento.target;
    if (!(alvo instanceof HTMLButtonElement)) return;
    const comando = BOTOES.find(([nome]) => nome === alvo.dataset["vista"]);
    if (comando !== undefined) verDe(comando[0]);
  };
  vistas.addEventListener("click", aoClicarVista);

  // Contexto perdido: o Three.js recria os recursos quando ele volta; falta redesenhar.
  tela.addEventListener("webglcontextrestored", desenhar);

  return {
    mostrar(malha: MalhaIndexada): void {
      if (!malhaValida(malha)) {
        throw new Error("malha inválida: não será desenhada");
      }
      const geometria = new BufferGeometry();
      geometria.setAttribute("position", new BufferAttribute(malha.posicoes, 3));
      geometria.setIndex(new BufferAttribute(malha.indices, 1));
      geometria.computeBoundingBox();
      const caixa: Box3 | null = geometria.boundingBox;
      if (caixa === null) {
        geometria.dispose();
        throw new Error("malha sem caixa envolvente: não será desenhada");
      }
      const nova: Caixa = { min: trio(caixa.min), max: trio(caixa.max) };
      // A vista é lida em relação à peça que sai, antes de trocar.
      const vista: Vista =
        volume === undefined ? { direcao: VISTAS.perspectiva, zoom: 1 } : vistaDaCamera(volume);
      const anterior = objeto;
      objeto = new Mesh(geometria, material);
      cena.add(objeto);
      try {
        // Lança se a caixa não servir (vazia, não finita): a peça anterior fica.
        olhar(nova, vista);
      } catch (erro) {
        cena.remove(objeto);
        geometria.dispose();
        objeto = anterior;
        throw erro;
      }
      if (anterior !== undefined) {
        cena.remove(anterior);
        anterior.geometry.dispose();
      }
      volume = nova;
      for (const botao of botoes) botao.disabled = false;
    },

    verDe,

    encerrar(): void {
      if (pedido !== 0) cancelAnimationFrame(pedido);
      observador.disconnect();
      controles.removeEventListener("change", desenhar);
      controles.dispose();
      tela.removeEventListener("keydown", aoTeclar);
      tela.removeEventListener("webglcontextrestored", desenhar);
      vistas.removeEventListener("click", aoClicarVista);
      vistas.remove();
      if (objeto !== undefined) {
        cena.remove(objeto);
        objeto.geometry.dispose();
      }
      material.dispose();
      renderizador.dispose();
      renderizador.domElement.remove();
    },
  };
}
