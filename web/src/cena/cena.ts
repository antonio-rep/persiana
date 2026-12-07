import {
  AmbientLight,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Quaternion,
  SRGBColorSpace,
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
import { CORES, envolvente } from "./montagem";
import type { CaixaDaMontagem } from "./montagem";

/** Vista com nome, ou "enquadrar": mesma direção, conteúdo inteiro no visor. */
export type ComandoDeVista = NomeDaVista | "enquadrar";

/** O que o visor mostra: a persiana montada (caixas) ou a peça isolada (malha). */
export type ModoDaCena = "montagem" | "peca";

export interface Cena {
  /**
   * Troca a persiana montada. `volume` é a caixa que a contém em qualquer
   * pose: a câmera se enquadra nela, mantendo a direção e o zoom que o usuário
   * escolheu, e só quando ela muda. Trocar só a pose (animação, D39) não mexe
   * na câmera. O primeiro conteúdo é enquadrado em perspectiva.
   */
  mostrarMontagem(caixas: readonly CaixaDaMontagem[], volume: Caixa): void;
  /** Troca a peça isolada, com a mesma regra de câmera. */
  mostrarPeca(malha: MalhaIndexada): void;
  /** Tira montagem e peça do visor e mostra `texto` no lugar (configuração com erro). */
  esvaziar(texto: string): void;
  /** Escolhe o que o visor mostra. */
  verModo(modo: ModoDaCena): void;
  /** Leva a câmera a uma vista. Sem conteúdo no visor, não faz nada. */
  verDe(comando: ComandoDeVista): void;
  /** Libera GPU, observadores e eventos. */
  encerrar(): void;
}

const COR_FUNDO = 0xf2f1ee;
const COR_PECA = 0x3d7ea6;

/** Teto de caixas desenhadas: muito acima de qualquer configuração dentro dos limites. */
const MAX_CAIXAS = 50_000;

const MODOS: readonly (readonly [ModoDaCena, string, string])[] = [
  ["montagem", "Montagem", "Persiana montada no vão, simplificada em caixas"],
  ["peca", "Peça", "Peça impressa isolada, a mesma do STL"],
];

const BOTOES: readonly (readonly [ComandoDeVista, string, string])[] = [
  ["enquadrar", "Enquadrar", "Mostra tudo, sem mudar o lado de onde se olha"],
  ["perspectiva", "Perspectiva", "Vista inclinada, por fora, da direita e de cima"],
  ["frente", "Frente", "Vista de frente, por fora"],
  ["lado", "Lado", "Vista de lado"],
  ["cima", "Cima", "Vista de cima"],
];

/** Passo do giro por teclado, em graus, e fator de cada toque em + ou -. */
const PASSO_DO_GIRO = 15;
const FATOR_DO_ZOOM = 0.8;

const trio = (v: Vector3): Vetor => [v.x, v.y, v.z];

const mesmaCaixa = (a: Caixa, b: Caixa): boolean =>
  a.min.every((v, i) => v === b.min[i]) && a.max.every((v, i) => v === b.max[i]);

const caixaFinita = (caixa: Caixa): boolean =>
  [...caixa.min, ...caixa.max].every(Number.isFinite);

function criarBotao(texto: string, dica: string): HTMLButtonElement {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.textContent = texto;
  botao.title = dica;
  return botao;
}

/**
 * Visualizador 3D dentro de `recipiente`. Z para cima; na montagem, X é a
 * largura do vão e +Y o interior (D38). Desenha só quando algo muda (câmera,
 * conteúdo ou tamanho), sem laço contínuo. As contas da câmera estão em
 * enquadramento.ts (D37).
 *
 * `controleDaMontagem`, se dado, entra na barra e só aparece com a montagem
 * no visor (controle de pose, D39).
 *
 * Lança se o navegador não fornecer WebGL; quem chama mostra o aviso.
 */
export function criarCena(recipiente: HTMLElement, controleDaMontagem?: HTMLElement): Cena {
  const renderizador = new WebGLRenderer({ antialias: true });
  renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const tela = renderizador.domElement;
  tela.tabIndex = 0;
  tela.setAttribute("role", "application");
  tela.setAttribute("aria-roledescription", "vista 3D");
  tela.setAttribute(
    "aria-label",
    "Vista 3D da persiana. Arraste para girar. Setas giram, mais e menos aproximam e afastam, Home enquadra.",
  );

  const barra = document.createElement("div");
  barra.className = "vistas";

  const grupoDeModos = document.createElement("div");
  grupoDeModos.className = "grupo";
  grupoDeModos.setAttribute("role", "group");
  grupoDeModos.setAttribute("aria-label", "O que mostrar");
  const botoesDeModo = MODOS.map(([modo, texto, dica]) => {
    const botao = criarBotao(texto, dica);
    botao.dataset["modo"] = modo;
    grupoDeModos.append(botao);
    return botao;
  });

  const grupoDeVistas = document.createElement("div");
  grupoDeVistas.className = "grupo";
  grupoDeVistas.setAttribute("role", "group");
  grupoDeVistas.setAttribute("aria-label", "Vistas da câmera");
  const botoesDeVista = BOTOES.map(([comando, texto, dica]) => {
    const botao = criarBotao(texto, dica);
    botao.dataset["vista"] = comando;
    botao.disabled = true;
    grupoDeVistas.append(botao);
    return botao;
  });
  barra.append(grupoDeModos, grupoDeVistas);
  if (controleDaMontagem !== undefined) {
    controleDaMontagem.hidden = true;
    barra.append(controleDaMontagem);
  }

  const aviso = document.createElement("p");
  aviso.className = "vazio";
  aviso.setAttribute("role", "status");
  aviso.hidden = true;

  // A barra fica acima da área de desenho, não sobre ela: não tapa a persiana.
  const area = document.createElement("div");
  area.className = "tela";
  area.append(tela, aviso);
  recipiente.replaceChildren(barra, area);

  const cena = new Scene();
  cena.background = new Color(COR_FUNDO);

  const camera = new PerspectiveCamera(FOV_VERTICAL_GRAUS, 1, 0.1, 10_000);
  camera.up.set(0, 0, 1);

  cena.add(new AmbientLight(0xffffff, 1.1));
  const luz = new DirectionalLight(0xffffff, 2.2);
  cena.add(luz);

  const materialDaPeca = new MeshStandardMaterial({
    color: COR_PECA,
    roughness: 0.75,
    metalness: 0,
    // Faces planas: não depende de normais por vértice, que a malha não traz.
    flatShading: true,
  });
  // Montagem: um cubo unitário desenhado uma vez por caixa, com matriz e cor por instância.
  const cubo = new BoxGeometry(1, 1, 1);
  const materialDaMontagem = new MeshStandardMaterial({ roughness: 0.8, metalness: 0 });

  /** Conteúdo de cada modo: o objeto na cena e a caixa que o contém. */
  let peca: { objeto: Mesh<BufferGeometry, MeshStandardMaterial>; caixa: Caixa } | undefined;
  let montagem:
    | { objeto: InstancedMesh<BoxGeometry, MeshStandardMaterial>; caixa: Caixa | undefined }
    | undefined;
  let modo: ModoDaCena = "montagem";

  const controles = new OrbitControls(camera, renderizador.domElement);

  let pedido = 0;
  const desenhar = (): void => {
    if (pedido !== 0) return;
    pedido = requestAnimationFrame(() => {
      pedido = 0;
      // A luz acompanha a câmera: o conteúdo nunca fica todo na sombra.
      luz.position.copy(camera.position);
      renderizador.render(cena, camera);
    });
  };
  controles.addEventListener("change", desenhar);

  const ajustarTamanho = (): void => {
    const largura = Math.max(1, area.clientWidth);
    const altura = Math.max(1, area.clientHeight);
    renderizador.setSize(largura, altura, false);
    camera.aspect = largura / altura;
    camera.updateProjectionMatrix();
    desenhar();
  };
  const observador = new ResizeObserver(ajustarTamanho);
  observador.observe(area);
  ajustarTamanho();

  /** Caixa do conteúdo em que a câmera foi posta por último; indefinida antes do primeiro. */
  let volume: Caixa | undefined;

  /** Põe a câmera olhando o centro da caixa, na vista pedida, e ajusta os limites. */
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
  };

  const vistaDaCamera = (referencia: Caixa): Vista =>
    vistaAtual(trio(camera.position), trio(controles.target), referencia, camera.fov, camera.aspect);

  /** Caixa do que está visível agora, se houver. */
  const caixaVisivel = (): Caixa | undefined =>
    modo === "montagem" ? montagem?.caixa : peca?.caixa;

  /**
   * Põe na tela o conteúdo do modo atual. Se a caixa dele mudou, a câmera vai
   * para ela mantendo a direção e o zoom relativo que tinha na anterior; se é
   * a mesma, a câmera fica como o usuário deixou (inclusive o deslocamento).
   */
  const atualizar = (): void => {
    if (peca !== undefined) peca.objeto.visible = modo === "peca";
    if (montagem !== undefined) montagem.objeto.visible = modo === "montagem";
    for (const botao of botoesDeModo) {
      botao.setAttribute("aria-pressed", String(botao.dataset["modo"] === modo));
    }
    const caixa = caixaVisivel();
    for (const botao of botoesDeVista) botao.disabled = caixa === undefined;
    if (controleDaMontagem !== undefined) {
      controleDaMontagem.hidden = modo !== "montagem" || caixa === undefined;
    }
    if (caixa !== undefined && (volume === undefined || !mesmaCaixa(caixa, volume))) {
      const vista: Vista =
        volume === undefined ? { direcao: VISTAS.perspectiva, zoom: 1 } : vistaDaCamera(volume);
      olhar(caixa, vista);
      volume = caixa;
    }
    desenhar();
  };

  const verDe = (comando: ComandoDeVista): void => {
    const caixa = caixaVisivel();
    if (caixa === undefined) return;
    const direcao = comando === "enquadrar" ? vistaDaCamera(caixa).direcao : VISTAS[comando];
    olhar(caixa, { direcao, zoom: 1 });
    volume = caixa;
    desenhar();
  };

  const verModo = (novo: ModoDaCena): void => {
    if (novo === modo) return;
    modo = novo;
    atualizar();
  };

  /**
   * Giro e zoom por teclado, em torno do alvo atual (que o usuário pode ter
   * deslocado), dentro dos limites de distância do conteúdo.
   */
  const mover = (azimute: number, polar: number, fator: number): void => {
    if (caixaVisivel() === undefined) return;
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

  const aoClicarNaBarra = (evento: Event): void => {
    const alvo = evento.target;
    if (!(alvo instanceof HTMLButtonElement)) return;
    const comando = BOTOES.find(([nome]) => nome === alvo.dataset["vista"]);
    if (comando !== undefined) verDe(comando[0]);
    const novoModo = MODOS.find(([nome]) => nome === alvo.dataset["modo"]);
    if (novoModo !== undefined) verModo(novoModo[0]);
  };
  barra.addEventListener("click", aoClicarNaBarra);

  // Contexto perdido: o Three.js recria os recursos quando ele volta; falta redesenhar.
  tela.addEventListener("webglcontextrestored", desenhar);

  const tirarPeca = (): void => {
    if (peca === undefined) return;
    cena.remove(peca.objeto);
    peca.objeto.geometry.dispose();
    peca = undefined;
  };

  const tirarMontagem = (): void => {
    if (montagem === undefined) return;
    cena.remove(montagem.objeto);
    // Libera os buffers das instâncias; cubo e material são compartilhados e ficam.
    montagem.objeto.dispose();
    montagem = undefined;
  };

  const esconderAviso = (): void => {
    aviso.hidden = true;
    aviso.textContent = "";
  };

  // Reaproveitados a cada caixa, para não criar milhares de objetos por atualização.
  const matriz = new Matrix4();
  const posicao = new Vector3();
  const giro = new Quaternion();
  const escala = new Vector3();
  const eixoX = new Vector3(1, 0, 0);
  const cor = new Color();

  return {
    mostrarMontagem(caixas: readonly CaixaDaMontagem[], volumeDaMontagem: Caixa): void {
      if (caixas.length > MAX_CAIXAS) {
        throw new Error("montagem com caixas demais: não será desenhada");
      }
      // Lança antes de tocar na cena se alguma caixa tiver número inválido.
      const ocupado = envolvente(caixas);
      if (
        caixas.length === 0 ||
        ocupado === undefined ||
        !caixaFinita(ocupado) ||
        !caixaFinita(volumeDaMontagem)
      ) {
        throw new Error("montagem com medida inválida: não será desenhada");
      }
      const caixa: Caixa = {
        min: [...volumeDaMontagem.min],
        max: [...volumeDaMontagem.max],
      };
      // Capacidade com folga: mudar o número de lâminas não recria o objeto toda vez.
      if (montagem === undefined || montagem.objeto.instanceMatrix.count < caixas.length) {
        tirarMontagem();
        const capacidade = Math.min(MAX_CAIXAS, Math.max(64, Math.ceil(caixas.length * 1.5)));
        const objeto = new InstancedMesh(cubo, materialDaMontagem, capacidade);
        cena.add(objeto);
        montagem = { objeto, caixa: undefined };
      }
      const { objeto } = montagem;
      caixas.forEach((c, i) => {
        posicao.set(...c.centro);
        giro.setFromAxisAngle(eixoX, c.giroX);
        escala.set(...c.tamanho);
        objeto.setMatrixAt(i, matriz.compose(posicao, giro, escala));
        // Cores do gerar.py são valores de tela (sRGB).
        objeto.setColorAt(i, cor.setRGB(...CORES[c.tipo], SRGBColorSpace));
      });
      objeto.count = caixas.length;
      objeto.instanceMatrix.needsUpdate = true;
      if (objeto.instanceColor !== null) objeto.instanceColor.needsUpdate = true;
      // O descarte por campo de visão usa a esfera de todas as instâncias.
      objeto.computeBoundingSphere();
      montagem.caixa = caixa;
      esconderAviso();
      atualizar();
    },

    mostrarPeca(malha: MalhaIndexada): void {
      if (!malhaValida(malha)) {
        throw new Error("malha inválida: não será desenhada");
      }
      const geometria = new BufferGeometry();
      geometria.setAttribute("position", new BufferAttribute(malha.posicoes, 3));
      geometria.setIndex(new BufferAttribute(malha.indices, 1));
      geometria.computeBoundingBox();
      const limites: Box3 | null = geometria.boundingBox;
      if (limites === null || limites.isEmpty()) {
        geometria.dispose();
        throw new Error("malha sem caixa envolvente: não será desenhada");
      }
      const caixa: Caixa = { min: trio(limites.min), max: trio(limites.max) };
      tirarPeca();
      const objeto = new Mesh(geometria, materialDaPeca);
      cena.add(objeto);
      peca = { objeto, caixa };
      esconderAviso();
      atualizar();
    },

    esvaziar(texto: string): void {
      tirarPeca();
      tirarMontagem();
      aviso.textContent = texto;
      aviso.hidden = false;
      atualizar();
    },

    verModo,
    verDe,

    encerrar(): void {
      if (pedido !== 0) cancelAnimationFrame(pedido);
      observador.disconnect();
      controles.removeEventListener("change", desenhar);
      controles.dispose();
      tela.removeEventListener("keydown", aoTeclar);
      tela.removeEventListener("webglcontextrestored", desenhar);
      barra.removeEventListener("click", aoClicarNaBarra);
      barra.remove();
      area.remove();
      tirarPeca();
      tirarMontagem();
      cubo.dispose();
      materialDaPeca.dispose();
      materialDaMontagem.dispose();
      renderizador.dispose();
      renderizador.domElement.remove();
    },
  };
}
