/** Para leer datos que llegan de fuera sin darlos por buenos. */
export function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}
