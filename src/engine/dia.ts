import { cabeEnHueco, diaDeHueco, MINUTOS_POR_DIA } from "./huecos";
import { finDePelicula, sePuedeEncadenar } from "./tiempos";
import type { Hueco, Minutos, NombrePausa, Pase, Pausa, Reglas } from "./tipos";

/** Regla que incumple una combinación de pases. */
export type Incumplimiento =
  | "fuera-de-hueco"
  | "repetida"
  | "maximo-diario"
  | "sin-margen"
  | `sin-${NombrePausa}`;

/**
 * Comprueba los pases elegidos para un día y devuelve las reglas que incumplen.
 * Una lista vacía significa que el día es válido.
 *
 * `huecosDelDia` son los huecos que empiezan ese día (ver `agruparHuecosPorDia`).
 */
export function comprobarDia(
  pases: Pase[],
  huecosDelDia: Hueco[],
  reglas: Reglas,
): Incumplimiento[] {
  const ordenados = [...pases].sort((a, b) => a.inicio - b.inicio);
  const incumplimientos: Incumplimiento[] = [];

  if (!ordenados.every((pase) => huecosDelDia.some((hueco) => cabeEnHueco(pase, hueco)))) {
    incumplimientos.push("fuera-de-hueco");
  }
  if (new Set(ordenados.map((pase) => pase.peliculaId)).size < ordenados.length) {
    incumplimientos.push("repetida");
  }
  if (ordenados.length > reglas.maximoPorDia) {
    incumplimientos.push("maximo-diario");
  }
  if (!parejas(ordenados).every(([a, b]) => sePuedeEncadenar(a, b, reglas.perfil))) {
    incumplimientos.push("sin-margen");
  }
  for (const pausa of reglas.pausas) {
    if (!respetaPausa(ordenados, huecosDelDia, pausa)) {
      incumplimientos.push(`sin-${pausa.nombre}`);
    }
  }
  return incumplimientos;
}

/** `ordenados` debe venir por hora de inicio. */
function respetaPausa(ordenados: Pase[], huecosDelDia: Hueco[], pausa: Pausa): boolean {
  const primero = ordenados[0];
  const ultimo = ordenados.at(-1);
  // La pausa solo se exige entre dos películas distintas.
  if (!primero || !ultimo || primero === ultimo) return true;

  const exigibles = pausasExigibles(huecosDelDia, [pausa]);
  const cabe = exigibles.some((exigible) => parejas(ordenados).some(([a, b]) => dejaPausa(a, b, exigible)));
  return !faltaPausa(primero, ultimo, exigibles, cabe ? 1 : 0);
}

/** Franja de una pausa en un día concreto. */
export interface PausaDelDia {
  desde: Minutos;
  hasta: Minutos;
  minimo: number;
}

/** Pausas que pueden exigirse un día: aquellas cuya franja está entera dentro de un hueco. */
export function pausasExigibles(huecosDelDia: Hueco[], pausas: Pausa[]): PausaDelDia[] {
  const hueco = huecosDelDia[0];
  if (!hueco) return [];
  const medianoche = diaDeHueco(hueco) * MINUTOS_POR_DIA;
  return pausas
    .map(({ desde, hasta, minimo }) => ({ desde: medianoche + desde, hasta: medianoche + hasta, minimo }))
    .filter(({ desde, hasta }) => huecosDelDia.some((h) => h.inicio <= desde && h.fin >= hasta));
}

/** Si entre dos pases seguidos queda tiempo para la pausa, dentro de su franja. */
export function dejaPausa(a: Pase, b: Pase, { desde, hasta, minimo }: PausaDelDia): boolean {
  return Math.min(b.inicio, hasta) - Math.max(finDePelicula(a), desde) >= minimo;
}

/**
 * Si falta alguna pausa entre el primer pase del día y el último. Solo se exigen las que quedan
 * entre películas.
 *
 * @param caben un bit por cada pausa de `exigibles` que ya cabe entre dos de los pases
 */
export function faltaPausa(primero: Pase, ultimo: Pase, exigibles: PausaDelDia[], caben: number): boolean {
  return exigibles.some(
    ({ desde, hasta }, i) => (caben & (1 << i)) === 0 && primero.inicio < desde && finDePelicula(ultimo) > hasta,
  );
}

/** [a, b, c] → [[a, b], [b, c]] */
function parejas(pases: Pase[]): [Pase, Pase][] {
  return pases.slice(1).map((pase, i) => [pases[i]!, pase]);
}
