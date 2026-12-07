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

export interface Cena {
  /** Troca a peça mostrada e enquadra a câmera nela. */
  mostrar(malha: MalhaIndexada): void;
  /** Libera GPU, observadores e eventos. */
  encerrar(): void;
}

const COR_FUNDO = 0xf2f1ee;
const COR_PECA = 0x3d7ea6;

/**
 * Visualizador 3D dentro de `recipiente`. Z para cima, como na impressão.
 * Desenha só quando algo muda (câmera, peça ou tamanho), sem laço contínuo.
 */
export function criarCena(recipiente: HTMLElement): Cena {
  const renderizador = new WebGLRenderer({ antialias: true });
  renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  recipiente.replaceChildren(renderizador.domElement);

  const cena = new Scene();
  cena.background = new Color(COR_FUNDO);

  const camera = new PerspectiveCamera(35, 1, 0.1, 10_000);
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

  const enquadrar = (caixa: Box3): void => {
    const centro = caixa.getCenter(new Vector3());
    const raio = Math.max(caixa.getSize(new Vector3()).length() / 2, 1);
    const metadeMenor =
      (Math.min(camera.fov, camera.fov * camera.aspect) * Math.PI) / 360;
    const distancia = (raio / Math.sin(metadeMenor)) * 1.1;
    const direcao = new Vector3(0.9, -1.4, 0.8).normalize();
    camera.position.copy(centro).addScaledVector(direcao, distancia);
    camera.near = Math.max(distancia / 100, 0.01);
    camera.far = distancia * 100;
    camera.updateProjectionMatrix();
    controles.target.copy(centro);
    controles.update();
  };

  return {
    mostrar(malha: MalhaIndexada): void {
      if (!malhaValida(malha)) {
        throw new Error("malha inválida: não será desenhada");
      }
      const geometria = new BufferGeometry();
      geometria.setAttribute("position", new BufferAttribute(malha.posicoes, 3));
      geometria.setIndex(new BufferAttribute(malha.indices, 1));
      geometria.computeBoundingBox();
      if (objeto !== undefined) {
        cena.remove(objeto);
        objeto.geometry.dispose();
      }
      objeto = new Mesh(geometria, material);
      cena.add(objeto);
      if (geometria.boundingBox !== null) {
        enquadrar(geometria.boundingBox);
      }
      desenhar();
    },

    encerrar(): void {
      if (pedido !== 0) cancelAnimationFrame(pedido);
      observador.disconnect();
      controles.removeEventListener("change", desenhar);
      controles.dispose();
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
