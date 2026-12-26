import type { Guardado } from "@/data/guardado";
import { hayQueConsultar } from "./actualizar";
import type { FichaTmdb } from "./emparejar";

/** Qué se sabe de una película de la cartelera, para mostrarlo al propietario. */
export interface FichaVista {
  id: string;
  titulo: string;
  director: string;
  tmdbId: number | null;
  /** `dudosa` incluye las que aún no se han consultado; `resuelta`, las decididas a mano sin TMDB. */
  estado: "con-ficha" | "dudosa" | "resuelta";
  /** Hay que preguntar a TMDB por ella. */
  pendiente: boolean;
}

/** Fichas de las películas, por orden alfabético. */
export function verFichas({ cartelera, idiomas }: Pick<Guardado, "cartelera" | "idiomas">, hoy: string): FichaVista[] {
  return cartelera.peliculas
    .map((pelicula): FichaVista => {
      const { id, titulo, director } = pelicula;
      const guardado = idiomas[id]?.titulo === titulo ? idiomas[id] : undefined;
      return {
        id,
        titulo,
        director,
        tmdbId: guardado?.tmdbId ?? null,
        estado: guardado && guardado.tmdbId !== null ? "con-ficha" : guardado?.manual ? "resuelta" : "dudosa",
        pendiente: hayQueConsultar(pelicula, guardado, hoy),
      };
    })
    .sort((a, b) => a.titulo.localeCompare(b.titulo, "es", { sensitivity: "base" }));
}

/** Número que ha escrito el usuario, o el de la dirección de la página de TMDB. null si no lo es. */
export function leerNumero(texto: string): number | null {
  const numero = /^(?:https?:\/\/(?:www\.)?themoviedb\.org\/movie\/)?([1-9]\d{0,8})(?:[-/?#].*)?$/.exec(texto.trim())?.[1];
  return numero ? Number(numero) : null;
}

export function direccionEnTmdb({ id }: Pick<FichaTmdb, "id">): string {
  return `https://www.themoviedb.org/movie/${id}?language=es-ES`;
}
