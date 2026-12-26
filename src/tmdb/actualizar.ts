import type { Pelicula } from "@/data/horarios";
import { esCodigoDeIdioma, type IdiomaGuardado, type Idiomas } from "@/data/idiomas";
import type { ClienteTmdb } from "./cliente";
import { elegirFicha, tituloParaBuscar, type FichaTmdb } from "./emparejar";

/** TMDB permite guardar sus datos seis meses como máximo; se renuevan con margen. */
const DIAS_VALIDOS = 150;

export interface Dudosa {
  pelicula: Pelicula;
  /** Lo encontrado en TMDB, para elegir a mano. */
  candidatas: FichaTmdb[];
}

export interface Actualizacion {
  idiomas: Idiomas;
  /** Películas consultadas ahora con una coincidencia segura. */
  nuevas: { pelicula: Pelicula; ficha: FichaTmdb }[];
  dudosas: Dudosa[];
}

/**
 * Completa los idiomas de las películas de la cartelera. Solo consulta las que faltan, las
 * dudosas y las caducadas. Las que han salido de la cartelera se olvidan al caducar.
 */
export async function actualizarIdiomas(
  peliculas: Pelicula[],
  guardados: Idiomas,
  cliente: ClienteTmdb,
  hoy: string,
): Promise<Actualizacion> {
  const enCartelera = new Set(peliculas.map(({ id }) => id));
  const idiomas: Record<string, IdiomaGuardado> = Object.fromEntries(
    Object.entries(guardados).filter(([id, guardado]) => enCartelera.has(id) || !caducado(guardado, hoy)),
  );
  const nuevas: Actualizacion["nuevas"] = [];
  const dudosas: Dudosa[] = [];

  // De una en una, para no cargar a TMDB.
  for (const pelicula of peliculas) {
    const guardado = idiomas[pelicula.id];
    const mismaPelicula = guardado?.titulo === pelicula.titulo;
    if (guardado && mismaPelicula) {
      // El idioma escrito a mano no viene de TMDB: no caduca.
      if (guardado.manual && guardado.tmdbId === null) continue;
      if (guardado.idioma !== null && !caducado(guardado, hoy)) continue;
    }

    const elegidaAMano = guardado?.manual && mismaPelicula ? guardado.tmdbId : null;
    const candidatas = elegidaAMano ? await fichas([elegidaAMano], cliente) : await buscar(pelicula, cliente);
    const ficha = elegidaAMano ? candidatas[0] : elegirFicha(pelicula, candidatas);
    if (ficha && esCodigoDeIdioma(ficha.idioma)) {
      idiomas[pelicula.id] = guardar(pelicula, ficha.idioma, ficha.id, elegidaAMano !== null, hoy);
      nuevas.push({ pelicula, ficha });
    } else {
      idiomas[pelicula.id] = guardar(pelicula, null, null, false, hoy);
      dudosas.push({ pelicula, candidatas });
    }
  }
  return { idiomas, nuevas, dudosas };
}

/** Corrige una película a mano, con su número de TMDB o con el código del idioma. Devuelve el error, si lo hay. */
export async function corregir(
  pelicula: Pelicula,
  valor: string,
  guardados: Idiomas,
  cliente: () => ClienteTmdb,
  hoy: string,
): Promise<{ idiomas: Idiomas; ficha: FichaTmdb | null } | { error: string }> {
  if (esCodigoDeIdioma(valor)) {
    return { idiomas: { ...guardados, [pelicula.id]: guardar(pelicula, valor, null, true, hoy) }, ficha: null };
  }
  if (!/^[1-9]\d{0,8}$/.test(valor)) {
    return { error: `"${valor}" no es un número de TMDB ni un idioma de dos letras, como es o en.` };
  }
  const ficha = await cliente().ficha(Number(valor));
  if (!ficha) return { error: `TMDB no tiene ninguna película con el número ${valor}.` };
  if (!esCodigoDeIdioma(ficha.idioma)) return { error: "TMDB no indica el idioma de esa película. Escríbelo tú." };
  return { idiomas: { ...guardados, [pelicula.id]: guardar(pelicula, ficha.idioma, ficha.id, true, hoy) }, ficha };
}

async function buscar(pelicula: Pelicula, cliente: ClienteTmdb): Promise<FichaTmdb[]> {
  const titulo = tituloParaBuscar(pelicula.titulo);
  let ids = await cliente.buscar(titulo);
  // A veces el cine añade un subtítulo que TMDB no tiene.
  const corto = titulo.split(":")[0]!.trim();
  if (ids.length === 0 && corto && corto !== titulo) ids = await cliente.buscar(corto);
  return fichas(ids, cliente);
}

async function fichas(ids: number[], cliente: ClienteTmdb): Promise<FichaTmdb[]> {
  const encontradas: FichaTmdb[] = [];
  for (const id of ids) {
    const ficha = await cliente.ficha(id);
    if (ficha) encontradas.push(ficha);
  }
  return encontradas;
}

function guardar(
  { titulo }: Pelicula,
  idioma: string | null,
  tmdbId: number | null,
  manual: boolean,
  consultado: string,
): IdiomaGuardado {
  return { titulo, idioma, tmdbId, manual, consultado };
}

function caducado({ consultado }: IdiomaGuardado, hoy: string): boolean {
  const dias = (Date.parse(hoy) - Date.parse(consultado)) / 86_400_000;
  return !(dias <= DIAS_VALIDOS);
}
