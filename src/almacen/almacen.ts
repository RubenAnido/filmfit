import { resolve } from "node:path";
import { crearAlmacenAzure } from "./almacen-azure";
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

let ultimo: { destino: string; almacen: Almacen } | undefined;

/**
 * El almacén configurado en FILMFIT_ALMACEN, o null si la carga está desactivada. Puede ser una
 * carpeta o la dirección de un contenedor de Azure Storage.
 */
export function obtenerAlmacen(destino = process.env.FILMFIT_ALMACEN): Almacen | null {
  if (!destino) return null;
  // Se reutiliza para aprovechar el permiso y los datos que ya tenga.
  if (ultimo?.destino !== destino) ultimo = { destino, almacen: crear(destino) };
  return ultimo.almacen;
}

function crear(destino: string): Almacen {
  if (!destino.startsWith("https://")) return crearAlmacenLocal(resolve(/* turbopackIgnore: true */ destino));
  // Las dos primeras las pone Azure; la tercera, infra/main.bicep.
  const { IDENTITY_ENDPOINT, IDENTITY_HEADER, FILMFIT_IDENTIDAD } = process.env;
  if (!IDENTITY_ENDPOINT || !IDENTITY_HEADER || !FILMFIT_IDENTIDAD) {
    throw new Error("La aplicación no tiene identidad de Azure para usar el almacén.");
  }
  return crearAlmacenAzure(destino, {
    direccion: IDENTITY_ENDPOINT,
    cabecera: IDENTITY_HEADER,
    cliente: FILMFIT_IDENTIDAD,
  });
}
