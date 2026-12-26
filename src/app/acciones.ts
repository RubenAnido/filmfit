"use server";

import { carteleraDe, type Origen } from "@/acceso/cartelera-permitida";
import { ahoraEnMadrid } from "@/data/fechas";
import { pasesDePelicula, type DiaDePases } from "@/planes/cartelera-vista";
import { obtenerAlternativas, obtenerPlanes } from "@/planes/obtener-planes";
import { soloPendientes } from "@/planes/pendientes";
import type { HuecoSolicitado, Respuesta, Solicitud } from "@/planes/tipos";

// Se ejecutan en el servidor: al navegador llega solo lo que pide, no toda la cartelera.
// Se pueden llamar sin pasar por la página, así que cada una comprueba el permiso.

export async function pedirPlanes(origen: Origen, solicitud: Solicitud): Promise<Respuesta> {
  const cartelera = await carteleraDe(origen);
  if (!cartelera) return { ok: false, mensaje: "Tu sesión ha caducado.", sesionCaducada: true };
  return obtenerPlanes(cartelera, solicitud, ahoraEnMadrid());
}

// Los pases de una película llegan sin filtrar: así, al cambiar los filtros, no hay que volver a pedirlos.
// Devuelven null si la sesión ha caducado.

export async function pedirPases(origen: Origen, peliculaId: string): Promise<DiaDePases[] | null> {
  const cartelera = await carteleraDe(origen);
  return cartelera && pasesDePelicula(soloPendientes(cartelera, ahoraEnMadrid()), peliculaId);
}

export async function pedirAlternativas(
  origen: Origen,
  peliculaId: string,
  huecos: HuecoSolicitado[],
): Promise<DiaDePases[] | null> {
  const cartelera = await carteleraDe(origen);
  return cartelera && obtenerAlternativas(cartelera, peliculaId, huecos, ahoraEnMadrid());
}
