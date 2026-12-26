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
