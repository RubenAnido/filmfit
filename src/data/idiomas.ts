import { esFecha } from "./fechas";
import type { Cartelera, Pelicula, Version } from "./horarios";

/** Lo que cuenta TMDB de una película. Cada dato va vacío si no lo sabe. */
export interface Detalles {
  /** Título en España; vacío si TMDB no lo tiene traducido. */
  titulo: string;
  argumento: string;
  /** AAAA-MM-DD del estreno original. */
  estreno: string;
  /** AAAA-MM-DD del primer estreno en cines de España. */
  estrenoEnEspana: string;
  generos: string[];
}

/** Lo que se guarda de una película, y de dónde sale. */
export interface IdiomaGuardado {
  /** Título en la cartelera: si cambia, se vuelve a consultar. */
  titulo: string;
  /** Código de dos letras ("es", "en"…), o null si no hay una coincidencia segura. */
  idioma: string | null;
  /** Número de la película en TMDB; null si no la hay o si el idioma se indicó a mano. */
  tmdbId: number | null;
  /** Códigos de los países de origen ("ES", "US"…); vacío si no se conocen. Falta en lo guardado antes de usarlos. */
  paises?: string[];
  /** Parte final de la dirección del cartel en TMDB; null si no tiene. Falta en lo guardado antes de usarlos. */
  cartel?: string | null;
  /** null si no tiene ficha. Falta en lo guardado antes de usarlos. */
  detalles?: Detalles | null;
  /** Elegido por el usuario: la búsqueda automática no lo cambia. */
  manual: boolean;
  /** AAAA-MM-DD de la consulta. */
  consultado: string;
}

/** Por identificador de película de la cartelera. */
export type Idiomas = Readonly<Record<string, IdiomaGuardado>>;

/** Permite cambiar el formato en el futuro sin interpretar mal lo guardado. */
const VERSION = 1;

/** Lee los idiomas guardados. Devuelve null si no tiene el formato esperado. */
export function leerIdiomas(texto: string): Idiomas | null {
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    return null;
  }
  if (!esObjeto(datos) || datos.version !== VERSION || !esObjeto(datos.peliculas)) return null;
  const entradas = Object.entries(datos.peliculas);
  return entradas.every((entrada): entrada is [string, IdiomaGuardado] => esGuardado(entrada[1]))
    ? Object.fromEntries(entradas)
    : null;
}

export function escribirIdiomas(peliculas: Idiomas): string {
  return `${JSON.stringify({ version: VERSION, peliculas }, null, 2)}\n`;
}

/** Lo que se sabe de una película. Con otro título no vale: lo guardado podría ser de otra. */
export function guardadoDe({ id, titulo }: Pick<Pelicula, "id" | "titulo">, idiomas: Idiomas): IdiomaGuardado | undefined {
  const guardado = Object.hasOwn(idiomas, id) ? idiomas[id] : undefined;
  return guardado?.titulo === titulo ? guardado : undefined;
}

/** Añade los títulos de TMDB y decide qué son los pases sin marca cuando se conoce el origen de la película. */
export function aplicarFichas({ peliculas, pases }: Cartelera, idiomas: Idiomas): Cartelera {
  const sinMarca = new Map(peliculas.map((pelicula) => [pelicula.id, versionSinMarca(guardadoDe(pelicula, idiomas))]));
  return {
    peliculas: peliculas.map((pelicula) => {
      const tituloTmdb = guardadoDe(pelicula, idiomas)?.detalles?.titulo;
      return tituloTmdb ? { ...pelicula, tituloTmdb } : pelicula;
    }),
    pases: pases.map((pase) =>
      pase.version === "SIN_MARCA" ? { ...pase, version: sinMarca.get(pase.peliculaId) ?? "SIN_MARCA" } : pase,
    ),
  };
}

/** Los del cine español. */
const LENGUAS_DE_ESPAÑA = ["es", "ca", "eu", "gl"];

/** El país dice si es española; el idioma, si una extranjera está doblada. */
function versionSinMarca(guardado: IdiomaGuardado | undefined): Version {
  const { idioma, paises = [] } = guardado ?? {};
  if (paises.includes("ES")) return "ESPAÑOLA";
  if (!idioma) return "SIN_MARCA";
  // Sin país solo se puede asegurar que está doblada si su idioma no es ninguno de los de aquí.
  if (paises.length === 0) return LENGUAS_DE_ESPAÑA.includes(idioma) ? "SIN_MARCA" : "DOBLADA";
  return idioma === "es" ? "EN_ESPAÑOL" : "DOBLADA";
}

const NOMBRES_DE_PAISES = new Intl.DisplayNames("es", { type: "region", fallback: "none" });
const LISTA = new Intl.ListFormat("es", { type: "conjunction" });

/** "Estados Unidos y Canadá"; vacío si no se conoce ninguno. */
export function nombrarPaises(paises: readonly string[]): string {
  // TMDB usa códigos propios para algunos países desaparecidos: no tienen nombre y se omiten.
  return LISTA.format(paises.flatMap((codigo) => NOMBRES_DE_PAISES.of(codigo) ?? []));
}

export function esCodigoDePais(valor: unknown): valor is string {
  return typeof valor === "string" && /^[A-Z]{2}$/.test(valor);
}

export function esCodigoDeIdioma(texto: string): boolean {
  return /^[a-z]{2}$/.test(texto);
}

/** Solo el nombre de un fichero: se añade a la dirección de TMDB y no debe poder llevar a otro sitio. */
export function esCartel(valor: unknown): valor is string {
  return typeof valor === "string" && /^\/[\w-]+\.(jpg|png|webp)$/.test(valor);
}

function esGuardado(valor: unknown): valor is IdiomaGuardado {
  return (
    esObjeto(valor) &&
    typeof valor.titulo === "string" &&
    (valor.idioma === null || (typeof valor.idioma === "string" && esCodigoDeIdioma(valor.idioma))) &&
    (valor.tmdbId === null || Number.isInteger(valor.tmdbId)) &&
    (valor.paises === undefined || (Array.isArray(valor.paises) && valor.paises.every(esCodigoDePais))) &&
    (valor.cartel === undefined || valor.cartel === null || esCartel(valor.cartel)) &&
    (valor.detalles === undefined || valor.detalles === null || sonDetalles(valor.detalles)) &&
    typeof valor.manual === "boolean" &&
    typeof valor.consultado === "string"
  );
}

function sonDetalles(valor: unknown): valor is Detalles {
  const esFechaOVacia = (fecha: unknown) => fecha === "" || (typeof fecha === "string" && esFecha(fecha));
  return (
    esObjeto(valor) &&
    typeof valor.titulo === "string" &&
    typeof valor.argumento === "string" &&
    esFechaOVacia(valor.estreno) &&
    esFechaOVacia(valor.estrenoEnEspana) &&
    Array.isArray(valor.generos) &&
    valor.generos.every((genero) => typeof genero === "string")
  );
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}
