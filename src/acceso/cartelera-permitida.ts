import { headers } from "next/headers";
import { obtenerAlmacen } from "@/almacen/almacen";
import { cargarCartelera, prepararGuardado, type CarteleraCargada } from "@/data/cartelera";
import { ahoraEnMadrid } from "@/data/fechas";
import { leerGuardado } from "@/data/guardado";
import type { Cartelera } from "@/data/horarios";
import { moverAlProximoFinDeSemana } from "@/planes/pendientes";
import { leerAcceso, puedeVerReales, type Acceso } from "./acceso";

/** De dónde salen los datos de la página. Se envía en cada petición para no mezclarlos. */
export type Origen = "demo" | "real";

export async function obtenerAcceso(): Promise<{ acceso: Acceso; permitido: boolean }> {
  // Primero las cabeceras: así la configuración se lee en cada petición, no al compilar.
  const cabeceras = await headers();
  const acceso = leerAcceso(cabeceras, process.env.FILMFIT_PROPIETARIO);
  return { acceso, permitido: puedeVerReales(acceso, process.env.NODE_ENV) };
}

/** Lo que puede ver quien abre la página: los datos reales, si tiene permiso y los hay. */
export async function carteleraDeLaPagina(): Promise<
  CarteleraCargada & { acceso: Acceso; origen: Origen; puedeCargar: boolean }
> {
  const { acceso, permitido } = await obtenerAcceso();
  const reales = permitido ? await cargarReales() : null;
  return {
    ...(reales ?? cargarDemo()),
    acceso,
    origen: reales ? "real" : "demo",
    puedeCargar: permitido && obtenerAlmacen() !== null,
  };
}

/**
 * Cartelera para una petición de una página ya abierta. Devuelve null si pide los datos reales
 * sin permiso, normalmente porque ha caducado la sesión. No se pasa a los ficticios: los planes
 * mezclarían dos carteleras.
 */
export async function carteleraDe(origen: Origen): Promise<Cartelera | null> {
  // Llega del navegador: cualquier otro valor se trata como la demo.
  if (origen !== "real") return cargarDemo().cartelera;

  if (!(await obtenerAcceso()).permitido) return null;
  const reales = await cargarReales();
  if (!reales) throw new Error("Ya no hay horarios reales.");
  return reales.cartelera;
}

/** Los horarios ficticios, siempre con fechas por venir. */
function cargarDemo(): CarteleraCargada {
  const demo = cargarCartelera();
  return { ...demo, cartelera: moverAlProximoFinDeSemana(demo.cartelera, ahoraEnMadrid()) };
}

let ultima: { texto: string; cargada: CarteleraCargada } | undefined;

/** Los horarios reales, o null si no hay. Antes de llamarla hay que comprobar el permiso. */
async function cargarReales(): Promise<CarteleraCargada | null> {
  const almacen = obtenerAlmacen();
  if (!almacen) {
    // El CSV copiado a mano en data/real.
    const cargada = cargarCartelera(undefined, true);
    return cargada.datosReales ? cargada : null;
  }
  const texto = await almacen.leer();
  if (texto === null) return null;
  // Interpretar los horarios cuesta más que comparar el texto: se conservan mientras no cambie.
  if (ultima?.texto !== texto) {
    const guardado = leerGuardado(texto);
    if (!guardado) throw new Error("Los horarios guardados están dañados.");
    ultima = { texto, cargada: prepararGuardado(guardado) };
  }
  return ultima.cargada;
}
