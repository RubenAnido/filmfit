import { aMinutos, deMinutos } from "@/data/fechas";
import { MINUTOS_POR_DIA } from "@/engine/huecos";
import type { Minutos } from "@/engine/tipos";
import { MAXIMO_DIAS, MAXIMO_HUECOS, type HuecoSolicitado, type Tramo } from "./tipos";

/** Horas entre las que se puede elegir: de 10:00 a 03:00 del día siguiente. */
export const HORAS_ELEGIBLES: Tramo = { desde: 10 * 60, hasta: 27 * 60 };
/** Los tiradores avanzan de cuarto en cuarto de hora y nunca se juntan del todo. */
export const PASO = 15;
export const DURACION_MINIMA = 60;
/** Horas de una franja nueva: de 11:00 a 01:00. */
const POR_DEFECTO: Tramo = { desde: 11 * 60, hasta: 25 * 60 };

/** Rato libre elegido en la pantalla. Las horas se cuentan desde las 00:00 de su día. */
export interface Franja extends Tramo {
  /** AAAA-MM-DD */
  fecha: string;
}

/**
 * Días para los que se puede pedir una franja: los que tienen algún pase dentro de las horas
 * elegibles. Un pase de madrugada cuenta en el día anterior, que es la noche a la que pertenece.
 */
export function diasConPases(pases: { inicio: Minutos }[], ahora: Minutos): string[] {
  const dias = new Set<string>();
  for (const { inicio } of pases) {
    const fecha = deMinutos(inicio - HORAS_ELEGIBLES.desde).fecha;
    const hora = inicio - medianoche(fecha);
    const minima = horaMinima(fecha, ahora);
    if (hora >= minima && hora < HORAS_ELEGIBLES.hasta && minima + DURACION_MINIMA <= HORAS_ELEGIBLES.hasta) {
      dias.add(fecha);
    }
  }
  return [...dias].sort();
}

/** Primera hora que se puede elegir ese día. Si es hoy, el siguiente cuarto de hora. */
export function horaMinima(fecha: string, ahora: Minutos): number {
  const transcurrido = Math.ceil((ahora - medianoche(fecha)) / PASO) * PASO;
  return Math.max(HORAS_ELEGIBLES.desde, transcurrido);
}

/** Franja de 11:00 a 01:00. Si es hoy y ya es más tarde, empieza ahora. */
export function franjaNueva(fecha: string, ahora: Minutos): Franja {
  const desde = Math.max(POR_DEFECTO.desde, horaMinima(fecha, ahora));
  return { fecha, desde, hasta: Math.max(POR_DEFECTO.hasta, Math.min(desde + DURACION_MINIMA, HORAS_ELEGIBLES.hasta)) };
}

/**
 * Franja que propone «Añadir franja»: el siguiente día sin ninguna o, si ya la tienen todos, un
 * rato libre de los días elegidos. null si no queda sitio.
 */
export function siguienteFranja(franjas: Franja[], dias: string[], ahora: Minutos): Franja | null {
  if (franjas.length >= MAXIMO_HUECOS) return null;
  const usados = new Set(franjas.map(({ fecha }) => fecha));
  if (usados.size < MAXIMO_DIAS) {
    const sinFranja = dias.filter((dia) => !usados.has(dia));
    const ultima = franjas.at(-1)?.fecha ?? "";
    const dia = sinFranja.find((dia) => dia > ultima) ?? sinFranja[0];
    if (dia) return franjaNueva(dia, ahora);
  }
  for (const dia of [...usados].sort()) {
    const libre = ratoLibre(franjas, dia, ahora);
    if (libre) return libre;
  }
  return null;
}

/** Cambia de día una franja. Conserva sus horas, salvo que ya hayan pasado o choquen con otra franja. */
export function cambiarDia(franja: Franja, fecha: string, otras: Franja[], ahora: Minutos): Franja {
  const desde = Math.max(franja.desde, horaMinima(fecha, ahora));
  const cambiada = { fecha, desde, hasta: Math.max(franja.hasta, Math.min(desde + DURACION_MINIMA, HORAS_ELEGIBLES.hasta)) };
  return seSolapa(cambiada, otras) ? (ratoLibre(otras, fecha, ahora) ?? cambiada) : cambiada;
}

/** Mueve un tirador sin pasar de los límites ni del otro tirador. */
export function moverTirador(franja: Franja, extremo: keyof Tramo, hora: number, ahora: Minutos): Franja {
  const [minima, maxima] =
    extremo === "desde"
      ? [horaMinima(franja.fecha, ahora), franja.hasta - DURACION_MINIMA]
      : [franja.desde + DURACION_MINIMA, HORAS_ELEGIBLES.hasta];
  return { ...franja, [extremo]: Math.max(minima, Math.min(hora, maxima)) };
}

/** Dos franjas pueden tocarse, pero no solaparse. */
export function seSolapa(franja: Franja, otras: Franja[]): boolean {
  return otras.some(
    (otra) => otra.fecha === franja.fecha && otra.desde < franja.hasta && franja.desde < otra.hasta,
  );
}

/** Formato que espera el servidor. Si la franja empieza pasada la medianoche, su fecha real es la siguiente. */
export function aHueco({ fecha, desde, hasta }: Franja): HuecoSolicitado {
  const inicio = deMinutos(medianoche(fecha) + desde);
  return { fecha: inicio.fecha, inicio: inicio.hora, fin: deMinutos(medianoche(fecha) + hasta).hora };
}

/** "18:00" o, pasada la medianoche, "01:00". */
export function textoHora(hora: number): string {
  return deMinutos(hora).hora;
}

export function esDeMadrugada(hora: number): boolean {
  return hora >= MINUTOS_POR_DIA;
}

/** Primer rato sin franjas dentro del horario por defecto. */
function ratoLibre(franjas: Franja[], fecha: string, ahora: Minutos): Franja | null {
  let desde = Math.max(POR_DEFECTO.desde, horaMinima(fecha, ahora));
  for (const franja of franjas.filter((otra) => otra.fecha === fecha).sort((a, b) => a.desde - b.desde)) {
    if (franja.desde - desde >= DURACION_MINIMA) return { fecha, desde, hasta: franja.desde };
    desde = Math.max(desde, franja.hasta);
  }
  return POR_DEFECTO.hasta - desde >= DURACION_MINIMA ? { fecha, desde, hasta: POR_DEFECTO.hasta } : null;
}

function medianoche(fecha: string): Minutos {
  return aMinutos(fecha, "00:00")!;
}
