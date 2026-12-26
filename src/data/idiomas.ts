import type { Cartelera } from "./horarios";

/** Idioma original y cartel de una película, y de dónde salen. */
export interface IdiomaGuardado {
  /** Título en la cartelera: si cambia, se vuelve a consultar. */
  titulo: string;
  /** Código de dos letras ("es", "en"…), o null si no hay una coincidencia segura. */
  idioma: string | null;
  /** Número de la película en TMDB; null si no la hay o si el idioma se indicó a mano. */
  tmdbId: number | null;
  /** Parte final de la dirección del cartel en TMDB; null si no tiene. Falta en lo guardado antes de usarlos. */
  cartel?: string | null;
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

/** Cambia los pases en CASTELLANO a ESPAÑOLA o DOBLADA cuando se conoce el idioma original de la película. */
export function distinguirDobladas({ peliculas, pases }: Cartelera, idiomas: Idiomas): Cartelera {
  const conocidos = new Map<string, string>();
  for (const { id, titulo } of peliculas) {
    const guardado = Object.hasOwn(idiomas, id) ? idiomas[id] : undefined;
    // Con otro título, lo guardado podría ser de otra película.
    if (guardado?.idioma && guardado.titulo === titulo) conocidos.set(id, guardado.idioma);
  }
  return {
    peliculas,
    pases: pases.map((pase) => {
      const idioma = conocidos.get(pase.peliculaId);
      if (pase.version !== "CASTELLANO" || !idioma) return pase;
      return { ...pase, version: idioma === "es" ? "ESPAÑOLA" : "DOBLADA" };
    }),
  };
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
    (valor.cartel === undefined || valor.cartel === null || esCartel(valor.cartel)) &&
    typeof valor.manual === "boolean" &&
    typeof valor.consultado === "string"
  );
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}
