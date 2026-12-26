import type { Pelicula } from "@/data/horarios";

/** Lo que interesa de una película de TMDB. */
export interface FichaTmdb {
  id: number;
  titulo: string;
  tituloOriginal: string;
  idioma: string;
  /** Códigos de los países de origen; vacío si TMDB no los sabe. */
  paises: string[];
  /** AAAA-MM-DD, o vacío si TMDB no lo sabe. */
  estreno: string;
  /** Lo mismo, del primer estreno en cines de España. */
  estrenoEnEspana: string;
  argumento: string;
  generos: string[];
  directores: string[];
  /** Parte final de la dirección de su cartel, o null si no tiene. */
  cartel: string | null;
}

/** Letras que no se separan en letra y tilde al normalizar. */
const LETRAS: Record<string, string> = { ł: "l", ø: "o", đ: "d", ð: "d", þ: "th", ß: "ss", æ: "ae", œ: "oe", ı: "i" };

/** Minúsculas, sin tildes ni signos, para comparar textos de fuentes distintas. */
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[łøđðþßæœı]/g, (letra) => LETRAS[letra]!)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Título sin las marcas que añade el cine, como "(re)" en los reestrenos. */
export function tituloParaBuscar(titulo: string): string {
  return titulo.replace(/\s*\([^)]*\)\s*$/, "").trim() || titulo;
}

/** Indica si coincide algún director. No importan el orden de nombre y apellidos ni los guiones. */
export function coincideDirector(director: string, directores: string[]): boolean {
  const clave = (nombre: string) => normalizar(nombre).split(" ").sort().join(" ");
  // "Jung-jae" puede estar escrito "Jungjae" o "Jung jae": valen las dos formas.
  const claves = (nombre: string) => [clave(nombre), clave(nombre.replace(/[-‐‑]/g, ""))].filter(Boolean);
  const deCartelera = director.split(",").flatMap(claves);
  const deTmdb = new Set(directores.flatMap(claves));
  return deCartelera.some((nombre) => deTmdb.has(nombre));
}

/**
 * Elige la ficha de una película, o null si no hay una segura. Exige que coincida el director:
 * con solo el título se confundirían versiones distintas de la misma historia.
 */
export function elegirFicha(pelicula: Pelicula, candidatas: FichaTmdb[]): FichaTmdb | null {
  const mismoDirector = candidatas.filter((ficha) => coincideDirector(pelicula.director, ficha.directores));
  const titulo = normalizar(tituloParaBuscar(pelicula.titulo));
  const mismoTitulo = mismoDirector.filter((ficha) =>
    [ficha.titulo, ficha.tituloOriginal].some((otro) => normalizar(otro) === titulo),
  );
  if (mismoTitulo.length === 1) return mismoTitulo[0]!;
  // Con otro título solo vale si no hay más opciones del mismo director: podría ser otra de la saga.
  return mismoTitulo.length === 0 && mismoDirector.length === 1 ? mismoDirector[0]! : null;
}
