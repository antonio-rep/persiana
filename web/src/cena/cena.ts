import {
  AmbientLight,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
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
import type { FaceDoCorte } from "./corte";
import { CORES, ehCordao, envolvente } from "./montagem";
import type { CaixaDaMontagem, TipoDeCaixa } from "./montagem";

/** Vista com nome, ou "enquadrar": mesma direção, conteúdo inteiro no visor. */
export type ComandoDeVista = NomeDaVista | "enquadrar";

/**
 * O que o visor mostra: a persiana montada (caixas), a peça isolada (malha)
 * ou o corte transversal da montagem (faces planas, D40).
 */
export type ModoDaCena = "montagem" | "peca" | "corte";

export interface Cena {
  /**
   * Troca a persiana montada. `volume` é a caixa que a contém em qualquer
   * pose: a câmera se enquadra nela, mantendo a direção e o zoom que o usuário
   * escolheu, e só quando ela muda. Trocar só a pose (animação, D39) não mexe
   * na câmera. O primeiro conteúdo é enquadrado em perspectiva.
   */
  mostrarMontagem(caixas: readonly CaixaDaMontagem[], volume: Caixa): void;
  /**
   * Troca o corte transversal: `faces` no plano X = `x`; `volume` é a caixa
   * que contém o corte em qualquer pose. Mesma regra de câmera da montagem.
   */
  mostrarCorte(faces: readonly FaceDoCorte[], x: number, volume: Caixa): void;
  /** Troca a peça isolada, com a mesma regra de câmera. */
  mostrarPeca(malha: MalhaIndexada): void;
  /** Tira montagem, corte e peça do visor e mostra `texto` no lugar (configuração com erro). */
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
const COR_CONTORNO = 0x1f2a30;

/**
 * Ordem de desenho das faces do corte, que ficam todas no mesmo plano: as de
 * número maior por cima. A caixa do passador envolve a tira, então a tira vai
 * por cima dela (senão sumiria); o cabo passa por dentro dos dois.
 */
const CAMADA: Readonly<Record<TipoDeCaixa, number>> = {
  perfil: 0,
  suporte: 0,
  travessa: 1,
  ponteira: 2,
  passador: 2,
  forro: 3,
  cabo: 4,
  elevacao: 4,
  espacamento: 4,
};

/** Legenda das cores, na ordem em que aparece. Ponteira e passador têm a mesma cor. */
const LEGENDA: readonly (readonly [TipoDeCaixa, string])[] = [
  ["forro", "Lâmina"],
  ["passador", "Ponteira e passador"],
  ["travessa", "Travessa"],
  ["perfil", "Perfil U"],
  ["suporte", "Suporte"],
  ["cabo", "Cabo guia (fixo)"],
  ["elevacao", "Cordão de elevação"],
  ["espacamento", "Cordão de espaçamento"],
];

/** Teto de caixas desenhadas: muito acima de qualquer configuração dentro dos limites. */
const MAX_CAIXAS = 50_000;

const MODOS: readonly (readonly [ModoDaCena, string, string])[] = [
  ["montagem", "Montagem", "Persiana montada no vão, simplificada em caixas"],
  ["peca", "Peça", "Peça impressa isolada, a mesma do STL"],
  [
    "corte",
    "Corte",
    "Seção vertical da persiana, de lado, pela primeira estação (onde passa o cabo guia, se houver)",
  ],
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

  const legenda = document.createElement("ul");
  legenda.className = "legenda";
  legenda.setAttribute("aria-label", "Legenda das cores");
  legenda.hidden = true;
  for (const [tipo, nome] of LEGENDA) {
    const item = document.createElement("li");
    const amostra = document.createElement("span");
    amostra.className = "amostra";
    amostra.setAttribute("aria-hidden", "true");
    // Cor pela propriedade do elemento (CSSOM), não por atributo `style`: a CSP permite.
    const [r, g, b] = CORES[tipo].map((v) => Math.round(v * 255));
    amostra.style.backgroundColor = `rgb(${r}, ${g}, ${b})`;
    item.append(amostra, nome);
    legenda.append(item);
  }

  const aviso = document.createElement("p");
  aviso.className = "vazio";
  aviso.setAttribute("role", "status");
  aviso.hidden = true;

  // A barra fica acima da área de desenho, não sobre ela: não tapa a persiana.
  const area = document.createElement("div");
  area.className = "tela";
  area.append(tela, aviso);
  recipiente.replaceChildren(barra, legenda, area);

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
  // Corte: faces chapadas e contornos, todos no mesmo plano. Sem teste de
  // profundidade; a ordem de desenho decide o que fica por cima.
  const materialDoCorte = new MeshBasicMaterial({
    vertexColors: true,
    side: DoubleSide,
    depthTest: false,
  });
  const materialDoContorno = new LineBasicMaterial({ color: COR_CONTORNO, depthTest: false });
  let corte:
    | {
        faces: Mesh<BufferGeometry, MeshBasicMaterial>;
        contornos: LineSegments<BufferGeometry, LineBasicMaterial>;
        capacidade: number;
        caixa: Caixa;
      }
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

  /**
   * Por modo: a caixa em que a câmera foi posta por último e a vista que
   * tinha. Cada modo guarda a sua, então o zoom dado no corte não vale para a
   * montagem (D40). Indefinido antes do primeiro conteúdo do modo.
   */
  const visao: Record<ModoDaCena, { caixa: Caixa; vista: Vista } | undefined> = {
    montagem: undefined,
    peca: undefined,
    corte: undefined,
  };
  /** Modo para o qual a câmera está posta agora. */
  let modoDaCamera: ModoDaCena | undefined;

  /** Vista em que cada modo abre: o corte é uma figura plana, vista de lado. */
  const vistaInicial = (m: ModoDaCena): Vista => ({
    direcao: m === "corte" ? VISTAS.lado : VISTAS.perspectiva,
    zoom: 1,
  });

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
  const caixaVisivel = (): Caixa | undefined => {
    if (modo === "montagem") return montagem?.caixa;
    if (modo === "corte") return corte?.caixa;
    return peca?.caixa;
  };

  /**
   * Põe na tela o conteúdo do modo atual. Se a câmera estava em outro modo,
   * volta à vista guardada deste (ou à inicial). Se a caixa do conteúdo mudou,
   * a câmera vai para ela mantendo a direção e o zoom relativo que tinha na
   * anterior; se é a mesma, fica como o usuário deixou (inclusive o deslocamento).
   */
  const atualizar = (): void => {
    if (peca !== undefined) peca.objeto.visible = modo === "peca";
    if (montagem !== undefined) montagem.objeto.visible = modo === "montagem";
    if (corte !== undefined) {
      corte.faces.visible = modo === "corte";
      corte.contornos.visible = modo === "corte";
    }
    for (const botao of botoesDeModo) {
      botao.setAttribute("aria-pressed", String(botao.dataset["modo"] === modo));
    }
    const caixa = caixaVisivel();
    for (const botao of botoesDeVista) botao.disabled = caixa === undefined;
    if (controleDaMontagem !== undefined) {
      // A pose vale para a montagem e para o corte dela.
      controleDaMontagem.hidden = modo === "peca" || caixa === undefined;
    }
    legenda.hidden = modo === "peca" || caixa === undefined;
    if (caixa !== undefined) {
      const anterior = visao[modo];
      if (modoDaCamera !== modo) {
        const vista = anterior?.vista ?? vistaInicial(modo);
        olhar(caixa, vista);
        visao[modo] = { caixa, vista };
        modoDaCamera = modo;
      } else if (anterior === undefined || !mesmaCaixa(caixa, anterior.caixa)) {
        const vista = anterior === undefined ? vistaInicial(modo) : vistaDaCamera(anterior.caixa);
        olhar(caixa, vista);
        visao[modo] = { caixa, vista };
      }
    }
    desenhar();
  };

  const verDe = (comando: ComandoDeVista): void => {
    const caixa = caixaVisivel();
    if (caixa === undefined) return;
    const direcao = comando === "enquadrar" ? vistaDaCamera(caixa).direcao : VISTAS[comando];
    const vista: Vista = { direcao, zoom: 1 };
    olhar(caixa, vista);
    visao[modo] = { caixa, vista };
    modoDaCamera = modo;
    desenhar();
  };

  const verModo = (novo: ModoDaCena): void => {
    if (novo === modo) return;
    // Guarda a vista do modo que sai, para voltar a ela depois.
    const saindo = modoDaCamera === undefined ? undefined : visao[modoDaCamera];
    if (saindo !== undefined) saindo.vista = vistaDaCamera(saindo.caixa);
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

  const tirarCorte = (): void => {
    if (corte === undefined) return;
    cena.remove(corte.faces, corte.contornos);
    corte.faces.geometry.dispose();
    corte.contornos.geometry.dispose();
    corte = undefined;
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

    mostrarCorte(faces: readonly FaceDoCorte[], x: number, volumeDoCorte: Caixa): void {
      if (faces.length > MAX_CAIXAS) {
        throw new Error("corte com faces demais: não será desenhado");
      }
      // Lança antes de tocar na cena se houver número inválido.
      if (
        faces.length === 0 ||
        !Number.isFinite(x) ||
        !caixaFinita(volumeDoCorte) ||
        !faces.every((f) => f.cantos.every((p) => p.every(Number.isFinite)))
      ) {
        throw new Error("corte com medida inválida: não será desenhado");
      }
      if (corte === undefined || corte.capacidade < faces.length) {
        tirarCorte();
        const capacidade = Math.min(MAX_CAIXAS, Math.max(64, Math.ceil(faces.length * 1.5)));
        // Por face: 4 vértices e 2 triângulos; no contorno, 4 segmentos (8 vértices).
        const geometria = new BufferGeometry();
        geometria.setAttribute("position", new BufferAttribute(new Float32Array(capacidade * 12), 3));
        geometria.setAttribute("color", new BufferAttribute(new Float32Array(capacidade * 12), 3));
        const indices = new Uint32Array(capacidade * 6);
        for (let i = 0; i < capacidade; i++) {
          indices.set([4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3], 6 * i);
        }
        geometria.setIndex(new BufferAttribute(indices, 1));
        const linhas = new BufferGeometry();
        linhas.setAttribute("position", new BufferAttribute(new Float32Array(capacidade * 24), 3));
        const objeto = new Mesh(geometria, materialDoCorte);
        const contornos = new LineSegments(linhas, materialDoContorno);
        // A caixa de descarte não é mantida a cada pose; o corte é pequeno e sempre desenhado.
        objeto.frustumCulled = false;
        contornos.frustumCulled = false;
        objeto.renderOrder = 1;
        contornos.renderOrder = 2;
        cena.add(objeto, contornos);
        corte = { faces: objeto, contornos, capacidade, caixa: volumeDoCorte };
      }
      const posicoes = corte.faces.geometry.getAttribute("position") as BufferAttribute;
      const cores = corte.faces.geometry.getAttribute("color") as BufferAttribute;
      const linhas = corte.contornos.geometry.getAttribute("position") as BufferAttribute;
      const emOrdem = [...faces].sort((a, b) => CAMADA[a.tipo] - CAMADA[b.tipo]);
      let contornadas = 0;
      emOrdem.forEach((face, i) => {
        // Cores do gerar.py são valores de tela (sRGB).
        cor.setRGB(...CORES[face.tipo], SRGBColorSpace);
        // Cabo e cordões são finos: o contorno escuro taparia a cor deles.
        const comContorno = face.tipo !== "cabo" && !ehCordao(face.tipo);
        face.cantos.forEach(([y, z], k) => {
          posicoes.setXYZ(4 * i + k, x, y, z);
          cores.setXYZ(4 * i + k, cor.r, cor.g, cor.b);
          if (!comContorno) return;
          const [y2, z2] = face.cantos[(k + 1) % 4]!;
          linhas.setXYZ(8 * contornadas + 2 * k, x, y, z);
          linhas.setXYZ(8 * contornadas + 2 * k + 1, x, y2, z2);
        });
        if (comContorno) contornadas += 1;
      });
      posicoes.needsUpdate = true;
      cores.needsUpdate = true;
      linhas.needsUpdate = true;
      corte.faces.geometry.setDrawRange(0, faces.length * 6);
      corte.contornos.geometry.setDrawRange(0, contornadas * 8);
      corte.caixa = { min: [...volumeDoCorte.min], max: [...volumeDoCorte.max] };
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
      tirarCorte();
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
      legenda.remove();
      area.remove();
      tirarPeca();
      tirarMontagem();
      tirarCorte();
      materialDoCorte.dispose();
      materialDoContorno.dispose();
      cubo.dispose();
      materialDaPeca.dispose();
      materialDaMontagem.dispose();
      renderizador.dispose();
      renderizador.domElement.remove();
    },
  };
}
