import { aMinutos, deMinutos } from "@/data/fechas";
import { MINUTOS_POR_DIA } from "@/engine/huecos";
import type { Minutos } from "@/engine/tipos";
import type { HuecoSolicitado, Tramo } from "./tipos";

/** Horas entre las que se puede elegir: de 10:00 a 03:00 del día siguiente. */
export const HORAS_ELEGIBLES: Tramo = { desde: 10 * 60, hasta: 27 * 60 };
/** Las franjas empiezan y acaban en cuartos de hora. */
export const PASO = 15;
export const DURACION_MINIMA = 60;
/** Duración de otra franja en un día que ya tiene alguna, si cabe. */
const DURACION_ANADIDA = 180;
/** Días que se ofrecen siempre. Con más, el menú tendría demasiadas filas. */
export const DIAS_FIJOS = 4;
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
  // Basta con mirar el último pase elegible de cada día.
  const ultimos = new Map<number, number>();
  for (const { inicio } of pases) {
    const dia = Math.floor((inicio - HORAS_ELEGIBLES.desde) / MINUTOS_POR_DIA);
    const hora = inicio - dia * MINUTOS_POR_DIA;
    if (hora < HORAS_ELEGIBLES.hasta && hora > (ultimos.get(dia) ?? -1)) ultimos.set(dia, hora);
  }
  return [...ultimos]
    .map(([dia, ultimo]) => ({ fecha: deMinutos(dia * MINUTOS_POR_DIA).fecha, ultimo }))
    .filter(({ fecha, ultimo }) => {
      const minima = horaMinima(fecha, ahora);
      return ultimo >= minima && minima + DURACION_MINIMA <= HORAS_ELEGIBLES.hasta;
    })
    .map(({ fecha }) => fecha)
    .sort();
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

/** Franja de un día añadido aparte: todas las horas elegibles. */
export function franjaCompleta(fecha: string, ahora: Minutos): Franja {
  return { fecha, desde: horaMinima(fecha, ahora), hasta: HORAS_ELEGIBLES.hasta };
}

/** Otra franja para un día que ya tiene alguna, en su mayor rato libre. null si no queda una hora. */
export function otraFranja(fecha: string, delDia: Franja[], ahora: Minutos): Franja | null {
  const [mayor] = ratosLibres(fecha, delDia, ahora).sort((a, b) => b.hasta - b.desde - (a.hasta - a.desde));
  return mayor ? { fecha, desde: mayor.desde, hasta: Math.min(mayor.hasta, mayor.desde + DURACION_ANADIDA) } : null;
}

/**
 * Lleva la franja entera al rato libre más cercano a la hora pedida, aunque haya que saltar otras.
 * Conserva su duración, salvo que no quepa: entonces se encoge.
 *
 * @param otras las demás franjas del mismo día
 */
export function moverFranja(franja: Franja, desde: number, otras: Franja[], ahora: Minutos): Franja {
  const duracion = franja.hasta - franja.desde;
  const centro = desde + duracion / 2;
  let mejor = franja;
  let menor = Infinity;
  for (const libre of ratosLibres(franja.fecha, otras, ahora)) {
    const nueva = colocar(franja, centro, libre);
    const distancia = Math.abs((nueva.desde + nueva.hasta) / 2 - centro);
    if (distancia < menor) [mejor, menor] = [nueva, distancia];
  }
  return mejor;
}

/** Mueve la franja entera un paso, para el teclado. Si no puede avanzar, salta al siguiente rato libre. */
export function empujarFranja(franja: Franja, paso: number, otras: Franja[], ahora: Minutos): Franja {
  const libres = ratosLibres(franja.fecha, otras, ahora);
  const actual = libres.findIndex(({ desde, hasta }) => desde <= franja.desde && franja.hasta <= hasta);
  const aqui = libres[actual];
  if (!aqui) return franja;
  const centro = (franja.desde + franja.hasta) / 2;
  const movida = colocar(franja, centro + paso, aqui);
  if (movida.desde !== franja.desde) return movida;
  const siguiente = libres[actual + Math.sign(paso)];
  return siguiente ? colocar(franja, centro, siguiente) : franja;
}

/** Mueve un extremo sin pasar de los límites, del otro extremo ni de las demás franjas del día. */
export function moverExtremo(franja: Franja, extremo: keyof Tramo, hora: number, otras: Franja[], ahora: Minutos): Franja {
  const [minima, maxima] = limitesDelExtremo(franja, extremo, otras, ahora);
  return { ...franja, [extremo]: Math.max(minima, Math.min(redondear(hora), maxima)) };
}

/** Primera y última hora a las que puede llegar un extremo. */
export function limitesDelExtremo(
  franja: Franja,
  extremo: keyof Tramo,
  otras: Franja[],
  ahora: Minutos,
): [minima: number, maxima: number] {
  if (extremo === "desde") {
    const anteriores = otras.filter(({ hasta }) => hasta <= franja.desde).map(({ hasta }) => hasta);
    return [Math.max(horaMinima(franja.fecha, ahora), ...anteriores), franja.hasta - DURACION_MINIMA];
  }
  const siguientes = otras.filter(({ desde }) => desde >= franja.hasta).map(({ desde }) => desde);
  return [franja.desde + DURACION_MINIMA, Math.min(HORAS_ELEGIBLES.hasta, ...siguientes)];
}

/** Días que se muestran: los primeros, siempre; de los demás, solo los que tienen alguna franja. */
export function diasALaVista(dias: string[], franjas: Franja[]): string[] {
  const conFranja = new Set(franjas.map(({ fecha }) => fecha));
  return dias.filter((dia, i) => i < DIAS_FIJOS || conFranja.has(dia));
}

/** Ratos sin franjas de un día, por orden, en los que cabe al menos la más corta. */
function ratosLibres(fecha: string, delDia: Franja[], ahora: Minutos): Tramo[] {
  const libres: Tramo[] = [];
  let desde = horaMinima(fecha, ahora);
  for (const franja of [...delDia].sort((a, b) => a.desde - b.desde)) {
    libres.push({ desde, hasta: franja.desde });
    desde = Math.max(desde, franja.hasta);
  }
  libres.push({ desde, hasta: HORAS_ELEGIBLES.hasta });
  return libres.filter((libre) => libre.hasta - libre.desde >= DURACION_MINIMA);
}

/** Pone la franja en un rato libre, con su centro lo más cerca posible del indicado. */
function colocar(franja: Franja, centro: number, libre: Tramo): Franja {
  const duracion = Math.min(franja.hasta - franja.desde, libre.hasta - libre.desde);
  const desde = Math.max(libre.desde, Math.min(redondear(centro - duracion / 2), libre.hasta - duracion));
  return { ...franja, desde, hasta: desde + duracion };
}

function redondear(hora: number): number {
  return Math.round(hora / PASO) * PASO;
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

function medianoche(fecha: string): Minutos {
  return aMinutos(fecha, "00:00")!;
}
