"use server";

import { cargarDemo } from "@/data/demo";
import { obtenerPlanes, sinDobladas } from "@/planes/obtener-planes";
import type { Respuesta, Solicitud } from "@/planes/tipos";

/** Se ejecuta en el servidor: al navegador solo llegan los planes, no todos los horarios. */
export async function pedirPlanes(solicitud: Solicitud): Promise<Respuesta> {
  return obtenerPlanes(sinDobladas(cargarDemo()), solicitud);
}
