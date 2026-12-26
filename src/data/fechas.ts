import type { Minutos } from "@/engine/tipos";

/**
 * Convierte "2027-01-08" y "18:00" en los minutos que usa el motor, o null si no existen.
 * Se usa UTC solo para contar días: así el cambio de hora no altera el resultado.
 */
export function aMinutos(fecha: string, hora: string): Minutos | null {
  const partesHora = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hora);
  if (!esFecha(fecha) || !partesHora) return null;
  return Date.parse(`${fecha}T00:00:00Z`) / 60_000 + Number(partesHora[1]) * 60 + Number(partesHora[2]);
}

/** Fecha real con formato AAAA-MM-DD; rechaza, por ejemplo, el 30 de febrero. */
export function esFecha(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const fecha = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(texto);
}

/** Operación inversa de `aMinutos`. */
export function deMinutos(minutos: Minutos): { fecha: string; hora: string } {
  const iso = new Date(minutos * 60_000).toISOString();
  return { fecha: iso.slice(0, 10), hora: iso.slice(11, 16) };
}

const RELOJ_DE_MADRID = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Madrid",
});

/** La hora actual como la marca un reloj en Madrid, que es como se anuncian los pases. */
export function ahoraEnMadrid(instante = new Date()): Minutos {
  // El formato sueco es "2027-01-08 18:00".
  const [fecha, hora] = RELOJ_DE_MADRID.format(instante).split(" ");
  return aMinutos(fecha!, hora!)!;
}
