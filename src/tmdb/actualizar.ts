import type { Pelicula } from "@/data/horarios";
import { esCodigoDeIdioma, type IdiomaGuardado, type Idiomas } from "@/data/idiomas";
import type { ClienteTmdb } from "./cliente";
import { elegirFicha, normalizar, tituloParaBuscar, type FichaTmdb } from "./emparejar";

/** TMDB permite guardar sus datos seis meses como máximo; se renuevan con margen. */
const DIAS_VALIDOS = 150;

/** Si hay que preguntar a TMDB por ella: es nueva, le faltan datos o los que hay son antiguos. */
export function hayQueConsultar({ titulo }: Pelicula, guardado: IdiomaGuardado | undefined, hoy: string): boolean {
  if (!guardado || guardado.titulo !== titulo) return true;
  // Lo decidido a mano sin TMDB no caduca: ni el idioma escrito ni «ninguna».
  if (guardado.manual && guardado.tmdbId === null) return false;
  if (guardado.tmdbId === null) return guardado.consultado !== hoy; // Dudosa: se prueba una vez al día.
  // En lo guardado antes de usar alguno de estos datos no se sabe si los tiene.
  const incompleto = [guardado.cartel, guardado.paises, guardado.detalles].includes(undefined);
  return incompleto || caducado(guardado, hoy);
}

/** Busca la ficha de una película. Si no hay una segura, devuelve lo encontrado para elegir a mano. */
export async function consultar(
  pelicula: Pelicula,
  guardado: IdiomaGuardado | undefined,
  cliente: ClienteTmdb,
  hoy: string,
): Promise<{ guardado: IdiomaGuardado; candidatas: FichaTmdb[] }> {
  // Si ya se sabía cuál es, se renueva la misma en lugar de volver a buscar.
  if (guardado?.titulo === pelicula.titulo && guardado.tmdbId !== null) {
    const ficha = await cliente.ficha(guardado.tmdbId);
    if (ficha && esCodigoDeIdioma(ficha.idioma)) {
      return { guardado: deFicha(pelicula, ficha, guardado.manual, hoy), candidatas: [] };
    }
  }
  const candidatas = await buscarCandidatas(pelicula, cliente);
  const ficha = elegirFicha(pelicula, candidatas);
  if (ficha && esCodigoDeIdioma(ficha.idioma)) return { guardado: deFicha(pelicula, ficha, false, hoy), candidatas: [] };
  return { guardado: { ...sinFicha(pelicula, hoy), manual: false }, candidatas };
}

/** Películas de TMDB con un título parecido. */
export async function buscarCandidatas(pelicula: Pelicula, cliente: ClienteTmdb): Promise<FichaTmdb[]> {
  const titulo = tituloParaBuscar(pelicula.titulo);
  let ids = await cliente.buscar(titulo);
  // A veces el cine añade un subtítulo que TMDB no tiene.
  const corto = titulo.split(":")[0]!.trim();
  if (ids.length === 0 && corto && corto !== titulo) ids = await cliente.buscar(corto);
  return (await Promise.all(ids.map((id) => cliente.ficha(id)))).filter((ficha) => ficha !== null);
}

/** Lo que elige el usuario: una película de TMDB por su número o, con null, ninguna. Devuelve el error, si lo hay. */
export async function elegirAMano(
  pelicula: Pelicula,
  numero: number | null,
  cliente: ClienteTmdb,
  hoy: string,
): Promise<IdiomaGuardado | string> {
  if (numero === null) return { ...sinFicha(pelicula, hoy), manual: true };
  const ficha = await cliente.ficha(numero);
  if (!ficha) return `TMDB no tiene ninguna película con el número ${numero}.`;
  if (!esCodigoDeIdioma(ficha.idioma)) return "TMDB no indica el idioma de esa película.";
  return deFicha(pelicula, ficha, true, hoy);
}

/** Quita lo caducado de las películas que ya no están en cartelera, como exige TMDB. */
export function olvidarCaducadas(idiomas: Idiomas, peliculas: Pelicula[], hoy: string): Idiomas {
  const enCartelera = new Set(peliculas.map(({ id }) => id));
  return Object.fromEntries(
    Object.entries(idiomas).filter(([id, guardado]) => enCartelera.has(id) || !caducado(guardado, hoy)),
  );
}

function deFicha({ titulo }: Pelicula, ficha: FichaTmdb, manual: boolean, hoy: string): IdiomaGuardado {
  const { id, idioma, paises, cartel, argumento, estreno, estrenoEnEspana, generos } = ficha;
  const detalles = { titulo: tituloEnEspana(titulo, ficha), argumento, estreno, estrenoEnEspana, generos };
  return { titulo, idioma, tmdbId: id, paises, cartel, detalles, manual, consultado: hoy };
}

/**
 * Si TMDB no tiene el título en español, da el original. Es el caso cuando son iguales y el cine usa
 * otro: entonces se deja vacío, para mostrar el del cine.
 */
function tituloEnEspana(delCine: string, { titulo, tituloOriginal, idioma }: FichaTmdb): string {
  const sinTraducir = titulo === tituloOriginal && idioma !== "es";
  return sinTraducir && normalizar(titulo) !== normalizar(tituloParaBuscar(delCine)) ? "" : titulo.trim();
}

function sinFicha({ titulo }: Pelicula, hoy: string) {
  return { titulo, idioma: null, tmdbId: null, paises: [], cartel: null, detalles: null, consultado: hoy };
}

function caducado({ consultado }: IdiomaGuardado, hoy: string): boolean {
  const dias = (Date.parse(hoy) - Date.parse(consultado)) / 86_400_000;
  return !(dias <= DIAS_VALIDOS);
}
