/**
 * Operações do Python que não têm equivalente exato no JavaScript e que o
 * `calcular()` do gerar.py usa. Cada uma reproduz o resultado do CPython bit a
 * bit; `python.test.ts` confere contra amostras geradas pelo próprio Python.
 */

/** `math.radians`: multiplica por pi/180. */
export function radianos(graus: number): number {
  return graus * (Math.PI / 180);
}

/** `math.degrees`: multiplica por 180/pi. */
export function graus(radianos: number): number {
  return radianos * (180 / Math.PI);
}

/**
 * `a // b` entre floats, pelo mesmo algoritmo do CPython (`float_divmod`):
 * parte do resto exato (`fmod`, que é o `%` do JavaScript) em vez de
 * `Math.floor(a / b)`, que erra quando a divisão arredonda para cima de um
 * inteiro (em Python, `7.0 // 0.1` é 69.0; `Math.floor(7 / 0.1)` é 70).
 */
export function divisaoInteira(a: number, b: number): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    throw new RangeError("divisaoInteira: operandos devem ser finitos");
  }
  if (b === 0) throw new RangeError("divisaoInteira: divisão por zero");
  let resto = a % b;
  let quociente = (a - resto) / b;
  if (resto !== 0 && b < 0 !== resto < 0) {
    resto += b;
    quociente -= 1.0;
  }
  if (quociente === 0) {
    // Zero com o sinal do quociente verdadeiro, como o CPython.
    return a / b < 0 || Object.is(a / b, -0) ? -0 : 0;
  }
  let piso = Math.floor(quociente);
  if (quociente - piso > 0.5) piso += 1.0;
  return piso;
}

/** Mantissa e expoente exatos de um float finito: |x| = mantissa * 2^expoente. */
function decompor(x: number): { negativo: boolean; mantissa: bigint; expoente: number } {
  const vista = new DataView(new ArrayBuffer(8));
  vista.setFloat64(0, x);
  const bits = vista.getBigUint64(0);
  const negativo = bits >> 63n === 1n;
  const expoenteBruto = Number((bits >> 52n) & 0x7ffn);
  const fracao = bits & 0xfffffffffffffn;
  if (expoenteBruto === 0) return { negativo, mantissa: fracao, expoente: -1074 };
  return { negativo, mantissa: fracao | (1n << 52n), expoente: expoenteBruto - 1075 };
}

/** Maior número de casas aceito por `fixo`; as mensagens usam 0 ou 1. */
export const MAX_CASAS = 20;

/**
 * `"%.Nf" % x` do Python: arredonda o valor binário exato do float, e no
 * empate exato vai para o dígito par. O `toFixed` do JavaScript, no empate,
 * vai para o maior: `(0.25).toFixed(1)` é "0.3", em Python é "0.2".
 *
 * A conta é feita em inteiros (BigInt), sem nenhuma operação de ponto
 * flutuante, para não depender de arredondamento intermediário.
 */
export function fixo(x: number, casas: number): string {
  if (!Number.isFinite(x)) throw new RangeError("fixo: valor deve ser finito");
  if (!Number.isInteger(casas) || casas < 0 || casas > MAX_CASAS) {
    throw new RangeError(`fixo: casas deve ser inteiro de 0 a ${MAX_CASAS}`);
  }
  const { negativo, mantissa, expoente } = decompor(x);
  const escala = 10n ** BigInt(casas);
  let inteiro: bigint;
  if (expoente >= 0) {
    inteiro = mantissa * escala * (1n << BigInt(expoente));
  } else {
    const numerador = mantissa * escala;
    const denominador = 1n << BigInt(-expoente);
    inteiro = numerador / denominador;
    const dobroDoResto = 2n * (numerador % denominador);
    if (dobroDoResto > denominador || (dobroDoResto === denominador && inteiro % 2n === 1n)) {
      inteiro += 1n;
    }
  }
  const digitos = inteiro.toString().padStart(casas + 1, "0");
  const corpo =
    casas === 0 ? digitos : `${digitos.slice(0, -casas)}.${digitos.slice(-casas)}`;
  // O Python mantém o sinal mesmo quando o arredondado é zero ("-0.0").
  return negativo ? `-${corpo}` : corpo;
}
