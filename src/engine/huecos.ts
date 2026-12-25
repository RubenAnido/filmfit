import { finDePelicula } from "./tiempos";
import type { Hueco, Pase } from "./tipos";

export const MINUTOS_POR_DIA = 24 * 60;

export type ErrorDeHuecos = "fin-no-posterior" | "solapados";

/** Comprueba los huecos antes de planificar. Dos huecos pueden tocarse, pero no solaparse. */
export function comprobarHuecos(huecos: Hueco[]): ErrorDeHuecos | null {
  if (huecos.some((h) => h.fin <= h.inicio)) return "fin-no-posterior";
  const ordenados = [...huecos].sort((a, b) => a.inicio - b.inicio);
  const solapados = ordenados.some((h, i) => {
    const anterior = ordenados[i - 1];
    return anterior !== undefined && h.inicio < anterior.fin;
  });
  return solapados ? "solapados" : null;
}

/** El pase se anuncia dentro del hueco y la película acaba, como tarde, a la hora de fin. */
export function cabeEnHueco(pase: Pase, hueco: Hueco): boolean {
  return pase.inicio >= hueco.inicio && finDePelicula(pase) <= hueco.fin;
}

/** Día en que empieza el hueco; sus pases de madrugada también cuentan en ese día. */
export function diaDeHueco(hueco: Hueco): number {
  return Math.floor(hueco.inicio / MINUTOS_POR_DIA);
}

export function agruparHuecosPorDia(huecos: Hueco[]): Map<number, Hueco[]> {
  const porDia = new Map<number, Hueco[]>();
  for (const hueco of huecos) {
    const dia = diaDeHueco(hueco);
    porDia.set(dia, [...(porDia.get(dia) ?? []), hueco]);
  }
  return porDia;
}
