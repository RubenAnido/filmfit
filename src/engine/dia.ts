import { cabeEnHueco, diaDeHueco, MINUTOS_POR_DIA } from "./huecos";
import { finDePelicula, sePuedeEncadenar } from "./tiempos";
import type { Hueco, NombrePausa, Pase, Pausa, Reglas } from "./tipos";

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
export function respetaPausa(ordenados: Pase[], huecosDelDia: Hueco[], pausa: Pausa): boolean {
  const primero = ordenados[0];
  const ultimo = ordenados.at(-1);
  const hueco = huecosDelDia[0];
  // La pausa solo se exige entre dos películas distintas.
  if (!primero || !ultimo || !hueco || primero === ultimo) return true;

  const medianoche = diaDeHueco(hueco) * MINUTOS_POR_DIA;
  const desde = medianoche + pausa.desde;
  const hasta = medianoche + pausa.hasta;

  const huecoCubreFranja = huecosDelDia.some((h) => h.inicio <= desde && h.fin >= hasta);
  const quedaEntrePeliculas = primero.inicio < desde && finDePelicula(ultimo) > hasta;
  if (!huecoCubreFranja || !quedaEntrePeliculas) return true;

  return parejas(ordenados).some(([a, b]) => {
    const libreDesde = Math.max(finDePelicula(a), desde);
    const libreHasta = Math.min(b.inicio, hasta);
    return libreHasta - libreDesde >= pausa.minimo;
  });
}

/** [a, b, c] → [[a, b], [b, c]] */
function parejas(pases: Pase[]): [Pase, Pase][] {
  return pases.slice(1).map((pase, i) => [pases[i]!, pase]);
}
