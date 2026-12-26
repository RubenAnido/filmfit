export const CAMPO = "rounded border border-current/30 bg-background px-2 py-1";
export const BOTON = "rounded border border-current/30 px-3 py-1 hover:bg-current/10 disabled:opacity-50";

/** "viernes, 8 de enero", a partir de AAAA-MM-DD. */
export function fechaLarga(fecha: string): string {
  return FORMATO_FECHA.format(new Date(`${fecha}T00:00:00Z`));
}

const FORMATO_FECHA = new Intl.DateTimeFormat("es-ES", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** "5 de febrero de 2016", a partir de AAAA-MM-DD. */
export function fechaConAno(fecha: string): string {
  return FORMATO_CON_ANO.format(new Date(`${fecha}T00:00:00Z`));
}

const FORMATO_CON_ANO = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "UTC" });

/** "vie 8", a partir de AAAA-MM-DD. */
export function diaCorto(fecha: string): string {
  return `${FORMATO_SEMANA.format(new Date(`${fecha}T00:00:00Z`))} ${Number(fecha.slice(8))}`;
}

const FORMATO_SEMANA = new Intl.DateTimeFormat("es-ES", { weekday: "short", timeZone: "UTC" });

/** "8 de enero de 2027, 18:00", en hora de Madrid. */
export function fechaYHora(fecha: Date): string {
  return FORMATO_FECHA_Y_HORA.format(fecha);
}

const FORMATO_FECHA_Y_HORA = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Madrid",
});
