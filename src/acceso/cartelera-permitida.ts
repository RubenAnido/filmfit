import { headers } from "next/headers";
import { cargarCartelera, type CarteleraCargada } from "@/data/cartelera";
import type { Cartelera } from "@/data/horarios";
import { leerAcceso, puedeVerReales, type Acceso } from "./acceso";

/** De dónde salen los datos de la página. Se envía en cada petición para no mezclarlos. */
export type Origen = "demo" | "real";

async function obtenerAcceso(): Promise<Acceso> {
  // Primero las cabeceras: así la configuración se lee en cada petición, no al compilar.
  const cabeceras = await headers();
  return leerAcceso(cabeceras, process.env.FILMFIT_PROPIETARIO);
}

/** Lo que puede ver quien abre la página: los datos reales, si tiene permiso y los hay. */
export async function carteleraDeLaPagina(): Promise<CarteleraCargada & { acceso: Acceso; origen: Origen }> {
  const acceso = await obtenerAcceso();
  const cargada = cargarCartelera(undefined, puedeVerReales(acceso, process.env.NODE_ENV));
  return { ...cargada, acceso, origen: cargada.datosReales ? "real" : "demo" };
}

/**
 * Cartelera para una petición de una página ya abierta. Devuelve null si pide los datos reales
 * sin permiso, normalmente porque ha caducado la sesión. No se pasa a los ficticios: los planes
 * mezclarían dos carteleras.
 */
export async function carteleraDe(origen: Origen): Promise<Cartelera | null> {
  // Llega del navegador: cualquier otro valor se trata como la demo.
  if (origen !== "real") return cargarCartelera(undefined, false).cartelera;

  if (!puedeVerReales(await obtenerAcceso(), process.env.NODE_ENV)) return null;
  const { cartelera, datosReales } = cargarCartelera(undefined, true);
  if (!datosReales) throw new Error("Ya no hay horarios reales.");
  return cartelera;
}
