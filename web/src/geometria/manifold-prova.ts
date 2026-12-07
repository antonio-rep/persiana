// Constantes do sólido de prova da fase 0. Ficam fora de manifold.ts para a
// página poder conferir o resultado sem importar o Manifold (que só o worker carrega).
export const PROVA_LADO = 10;
export const PROVA_FURO = 4;
/** Cubo de lado 10 com cavidade cúbica de lado 4 no centro. */
export const PROVA_VOLUME_ESPERADO = PROVA_LADO ** 3 - PROVA_FURO ** 3;
