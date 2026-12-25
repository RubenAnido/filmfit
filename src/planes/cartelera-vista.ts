import { CINES } from "@/data/cines";
import { deMinutos } from "@/data/fechas";
import type { Cartelera, PaseDeCartelera, Version } from "@/data/horarios";

/** Lo que se ve de cada película en la lista. */
export interface PeliculaVista {
  id: string;
  titulo: string;
  director: string;
  duracionMin: number;
  versiones: Version[];
  /** Número de cines en los que tiene pases. */
  cines: number;
}

/** Pases de una película en un día, por cine. */
export interface DiaDePases {
  /** AAAA-MM-DD */
  fecha: string;
  cines: { nombre: string; pases: { id: string; hora: string; version: Version; formato: string }[] }[];
}

const ORDEN_DE_VERSIONES: Version[] = ["VOSE", "CASTELLANO", "DOBLADA"];

/** Películas por orden alfabético, cada una una sola vez. */
export function resumirPeliculas({ peliculas, pases }: Cartelera): PeliculaVista[] {
  const porPelicula = new Map<string, PaseDeCartelera[]>();
  for (const pase of pases) {
    const suyos = porPelicula.get(pase.peliculaId);
    if (suyos) suyos.push(pase);
    else porPelicula.set(pase.peliculaId, [pase]);
  }
  return peliculas
    .map(({ id, titulo, director }) => {
      const suyos = porPelicula.get(id) ?? [];
      return {
        id,
        titulo,
        director,
        // Una proyección especial puede durar algún minuto más: se muestra la mayor.
        duracionMin: Math.max(0, ...suyos.map((pase) => pase.duracion)),
        versiones: ORDEN_DE_VERSIONES.filter((version) => suyos.some((pase) => pase.version === version)),
        cines: new Set(suyos.map((pase) => pase.cineId)).size,
      };
    })
    .sort((a, b) => a.titulo.localeCompare(b.titulo, "es", { sensitivity: "base" }));
}

/** Todos los pases de una película, por fecha, cine y hora. */
export function pasesDePelicula({ pases }: Cartelera, peliculaId: string): DiaDePases[] {
  const suyos = pases.filter((pase) => pase.peliculaId === peliculaId).sort((a, b) => a.inicio - b.inicio);
  const fechas = [...new Set(suyos.map((pase) => deMinutos(pase.inicio).fecha))];

  return fechas.map((fecha) => ({
    fecha,
    cines: CINES.map((cine) => ({
      nombre: cine.nombre,
      pases: suyos
        .filter((pase) => pase.cineId === cine.id && deMinutos(pase.inicio).fecha === fecha)
        .map((pase) => ({
          id: pase.id,
          hora: deMinutos(pase.inicio).hora,
          version: pase.version,
          formato: pase.formato === "estandar" ? "" : pase.formato.split("+").join(" "),
        })),
    })).filter((cine) => cine.pases.length > 0),
  }));
}
