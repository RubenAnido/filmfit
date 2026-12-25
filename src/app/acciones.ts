"use server";

import { cargarCartelera } from "@/data/cartelera";
import { pasesDePelicula, type DiaDePases } from "@/planes/cartelera-vista";
import { obtenerPlanes, sinDobladas } from "@/planes/obtener-planes";
import type { Respuesta, Solicitud } from "@/planes/tipos";

// Se ejecutan en el servidor: al navegador llega solo lo que pide, no toda la cartelera.

export async function pedirPlanes(solicitud: Solicitud): Promise<Respuesta> {
  return obtenerPlanes(sinDobladas(cargarCartelera().cartelera), solicitud);
}

export async function pedirPases(peliculaId: string): Promise<DiaDePases[]> {
  return pasesDePelicula(sinDobladas(cargarCartelera().cartelera), peliculaId);
}
