"use server";

import { carteleraDe, type Origen, type SinDatos } from "@/acceso/cartelera-permitida";
import { ahoraEnMadrid } from "@/data/fechas";
import { detallesDePelicula, pasesDePelicula, type DetallesVista, type DiaDePases } from "@/planes/cartelera-vista";
import { obtenerAlternativas, obtenerPlanes } from "@/planes/obtener-planes";
import { soloPendientes } from "@/planes/pendientes";
import type { HuecoSolicitado, Respuesta, Solicitud } from "@/planes/tipos";

// Se ejecutan en el servidor: al navegador llega solo lo que pide, no toda la cartelera.
// Se pueden llamar sin pasar por la página, así que cada una comprueba el permiso.

export async function pedirPlanes(origen: Origen, solicitud: Solicitud): Promise<Respuesta> {
  const cartelera = await carteleraDe(origen);
  if (cartelera === "sesion-caducada") return { ok: false, mensaje: "Tu sesión ha caducado.", sesionCaducada: true };
  if (cartelera === "retirados") {
    return { ok: false, mensaje: "Estos horarios ya no están disponibles. Recarga la página." };
  }
  return obtenerPlanes(cartelera, solicitud, ahoraEnMadrid());
}

// Los pases de una película llegan sin filtrar: así, al cambiar los filtros, no hay que volver a pedirlos.
// Si ya no se pueden dar, devuelven el motivo.

/** Los detalles también se piden al abrirla: los argumentos de todas harían más pesada la página. */
export async function pedirPelicula(
  origen: Origen,
  peliculaId: string,
): Promise<{ detalles: DetallesVista | null; dias: DiaDePases[] } | SinDatos> {
  const cartelera = await carteleraDe(origen);
  if (typeof cartelera === "string") return cartelera;
  return {
    detalles: detallesDePelicula(cartelera, peliculaId),
    dias: pasesDePelicula(soloPendientes(cartelera, ahoraEnMadrid()), peliculaId),
  };
}

export async function pedirAlternativas(
  origen: Origen,
  peliculaId: string,
  huecos: HuecoSolicitado[],
): Promise<DiaDePases[] | SinDatos> {
  const cartelera = await carteleraDe(origen);
  if (typeof cartelera === "string") return cartelera;
  return obtenerAlternativas(cartelera, peliculaId, huecos, ahoraEnMadrid());
}
