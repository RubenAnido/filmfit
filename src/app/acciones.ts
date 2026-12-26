"use server";

import { cargarCartelera } from "@/data/cartelera";
import { pasesDePelicula, type DiaDePases } from "@/planes/cartelera-vista";
import { obtenerAlternativas, obtenerPlanes } from "@/planes/obtener-planes";
import type { HuecoSolicitado, Respuesta, Solicitud } from "@/planes/tipos";

// Se ejecutan en el servidor: al navegador llega solo lo que pide, no toda la cartelera.

export async function pedirPlanes(solicitud: Solicitud): Promise<Respuesta> {
  return obtenerPlanes(cargarCartelera().cartelera, solicitud);
}

// Los pases de una película llegan sin filtrar: así, al cambiar los filtros, no hay que volver a pedirlos.

export async function pedirPases(peliculaId: string): Promise<DiaDePases[]> {
  return pasesDePelicula(cargarCartelera().cartelera, peliculaId);
}

export async function pedirAlternativas(peliculaId: string, huecos: HuecoSolicitado[]): Promise<DiaDePases[]> {
  return obtenerAlternativas(cargarCartelera().cartelera, peliculaId, huecos);
}
