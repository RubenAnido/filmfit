import { resolve } from "node:path";
import { crearAlmacenLocal } from "./almacen-local";

/**
 * Dónde se guardan los horarios reales. El resto de la aplicación solo conoce estas dos
 * operaciones: cambiar de sitio no afecta ni a las pantallas ni al motor.
 */
export interface Almacen {
  /** Lo último guardado, o null si todavía no hay nada. */
  leer(): Promise<string | null>;
  /** Sustituye lo anterior de una vez: si falla, sigue lo que había. */
  guardar(texto: string): Promise<void>;
}

/** El almacén configurado en FILMFIT_ALMACEN (una carpeta), o null si la carga está desactivada. */
export function obtenerAlmacen(destino = process.env.FILMFIT_ALMACEN): Almacen | null {
  return destino ? crearAlmacenLocal(resolve(/* turbopackIgnore: true */ destino)) : null;
}
