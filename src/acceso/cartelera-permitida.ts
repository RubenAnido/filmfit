import { io } from "next/cache";
import { headers } from "next/headers";
import { obtenerAlmacen } from "@/almacen/almacen";
import { cargarCartelera, prepararGuardado, type CarteleraCargada } from "@/data/cartelera";
import { ahoraEnMadrid } from "@/data/fechas";
import { leerGuardado } from "@/data/guardado";
import type { Cartelera } from "@/data/horarios";
import { moverAlProximoFinDeSemana, soloPendientes } from "@/planes/pendientes";
import { leerAcceso, puedeVerReales, type Acceso } from "./acceso";

/** De dónde salen los datos de la página. Se envía en cada petición para no mezclarlos. */
export type Origen =
  | "demo"
  /** Los horarios reales, para el propietario. */
  | "real"
  /** Los mismos, para un visitante, mientras el propietario los comparta. */
  | "publico";

/** Por qué no se puede atender una petición de una página ya abierta. */
export type SinDatos = "sesion-caducada" | "retirados";

/** Lo que espera un visitante al almacén antes de ver la demo. */
const ESPERA_DE_VISITANTE_MS = 4000;

export async function obtenerAcceso(): Promise<{ acceso: Acceso; permitido: boolean }> {
  // Primero las cabeceras: así la configuración se lee en cada petición, no al compilar.
  const cabeceras = await headers();
  // Tras responder, Next.js prepara otra copia de la página para navegar más rápido, con las cabeceras
  // ya leídas. Esto la detiene aquí: ni el reloj ni el almacén se pueden leer en esa copia.
  await io();
  const acceso = leerAcceso(cabeceras, process.env.FILMFIT_PROPIETARIO);
  return { acceso, permitido: puedeVerReales(acceso, process.env.NODE_ENV) };
}

/** Lo que puede ver quien abre la página: los datos reales, si los hay y le corresponden. */
export async function carteleraDeLaPagina(): Promise<
  CarteleraCargada & { acceso: Acceso; origen: Origen; puedeCargar: boolean; publico: boolean }
> {
  const { acceso, permitido } = await obtenerAcceso();
  if (!permitido) {
    const publica = await cargarPublica(acceso);
    return { ...(publica ?? cargarDemo()), acceso, origen: publica ? "publico" : "demo", puedeCargar: false, publico: publica !== null };
  }
  const reales = await cargarReales();
  return {
    ...(reales?.cargada ?? cargarDemo()),
    acceso,
    origen: reales ? "real" : "demo",
    puedeCargar: obtenerAlmacen() !== null,
    publico: reales?.publico ?? false,
  };
}

/** Si el propietario ha elegido que los visitantes vean sus horarios. Solo para quien tenga permiso. */
export async function sonPublicos(): Promise<boolean> {
  return (await cargarReales())?.publico ?? false;
}

/** Los horarios que comparte el propietario, o null si el visitante debe ver la demo. */
async function cargarPublica(acceso: Acceso): Promise<CarteleraCargada | null> {
  if (!puedenSerPublicos(acceso)) return null;
  let reloj: NodeJS.Timeout | undefined;
  const espera = new Promise<never>((_, rechazar) => {
    reloj = setTimeout(() => rechazar(new Error("El almacén tarda demasiado.")), ESPERA_DE_VISITANTE_MS);
  });
  try {
    const reales = await Promise.race([cargarReales(), espera]);
    if (!reales?.publico) return null;
    // Con horarios caducados no podría hacer nada: es mejor la demo.
    return soloPendientes(reales.cargada.cartelera, ahoraEnMadrid()).pases.length > 0 ? reales.cargada : null;
  } catch (error) {
    // Al visitante no le importa el almacén: ve la demo. El motivo queda en los mensajes de la aplicación.
    console.error("No se pueden leer los horarios compartidos:", error);
    return null;
  } finally {
    clearTimeout(reloj);
  }
}

/** Sin inicio de sesión configurado no hay nada que compartir: nadie podría dejar de hacerlo. */
function puedenSerPublicos(acceso: Acceso): boolean {
  return acceso.tipo !== "desactivado" && obtenerAlmacen() !== null;
}

/**
 * Cartelera para una petición de una página ya abierta, o el motivo por el que ya no se le puede
 * dar. No se pasa a los ficticios: los planes mezclarían dos carteleras.
 */
export async function carteleraDe(origen: Origen): Promise<Cartelera | SinDatos> {
  // Llega del navegador: cualquier otro valor se trata como la demo.
  if (origen !== "real" && origen !== "publico") return cargarDemo().cartelera;

  const { acceso, permitido } = await obtenerAcceso();
  if (origen === "real") {
    if (!permitido) return "sesion-caducada";
    const reales = await cargarReales();
    if (!reales) throw new Error("Ya no hay horarios reales.");
    return reales.cargada.cartelera;
  }
  if (!puedenSerPublicos(acceso)) return "retirados";
  const reales = await cargarReales();
  return reales?.publico ? reales.cargada.cartelera : "retirados";
}

/** Los horarios ficticios, siempre con fechas por venir. */
function cargarDemo(): CarteleraCargada {
  const demo = cargarCartelera();
  return { ...demo, cartelera: moverAlProximoFinDeSemana(demo.cartelera, ahoraEnMadrid()) };
}

interface Reales {
  cargada: CarteleraCargada;
  publico: boolean;
}

let ultima: ({ texto: string } & Reales) | undefined;

/** Los horarios reales, o null si no hay. Quien la llama debe comprobar el permiso o que sean públicos. */
async function cargarReales(): Promise<Reales | null> {
  const almacen = obtenerAlmacen();
  if (!almacen) {
    // El CSV copiado a mano en data/real.
    const cargada = cargarCartelera(undefined, true);
    return cargada.datosReales ? { cargada, publico: false } : null;
  }
  const texto = await almacen.leer();
  if (texto === null) return null;
  // Interpretar los horarios cuesta más que comparar el texto: se conservan mientras no cambie.
  if (ultima?.texto !== texto) {
    const guardado = leerGuardado(texto);
    if (!guardado) throw new Error("Los horarios guardados están dañados.");
    ultima = { texto, cargada: prepararGuardado(guardado), publico: guardado.publico };
  }
  return ultima;
}
