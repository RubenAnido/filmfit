"use server";

import { obtenerAcceso } from "@/acceso/cartelera-permitida";
import { obtenerAlmacen } from "@/almacen/almacen";
import { ahoraEnMadrid, deMinutos } from "@/data/fechas";
import { escribirGuardado, leerGuardado, type Guardado } from "@/data/guardado";
import type { Pelicula } from "@/data/horarios";
import type { IdiomaGuardado } from "@/data/idiomas";
import { buscarCandidatas, consultar, elegirAMano } from "@/tmdb/actualizar";
import { crearCliente, ErrorDeTmdb, type ClienteTmdb } from "@/tmdb/cliente";
import type { FichaTmdb } from "@/tmdb/emparejar";
import { verFichas, type FichaVista } from "@/tmdb/fichas";
import { PELICULAS_POR_TANDA } from "./tandas";

export type FalloDeTmdb = { ok: false; mensaje: string; sesionCaducada?: true };
/** Candidatas por identificador de película. */
export type Candidatas = Record<string, FichaTmdb[]>;

/** Consulta unas pocas películas y guarda lo encontrado. La página repite hasta acabar, y así muestra el avance. */
export async function buscarFichas(
  ids: string[],
): Promise<{ ok: true; fichas: FichaVista[]; candidatas: Candidatas } | FalloDeTmdb> {
  return conTmdb(async (cliente, leer, guardar, hoy) => {
    if (!Array.isArray(ids) || ids.length > PELICULAS_POR_TANDA) return fallo("La petición no es correcta.");
    const { cartelera, idiomas } = await leer();
    const nuevos: Record<string, IdiomaGuardado> = {};
    const candidatas: Candidatas = {};
    // De una en una, para no cargar a TMDB.
    for (const pelicula of cartelera.peliculas.filter(({ id }) => ids.includes(id))) {
      const resultado = await consultar(pelicula, idiomas[pelicula.id], cliente, hoy);
      nuevos[pelicula.id] = resultado.guardado;
      if (resultado.guardado.tmdbId === null) candidatas[pelicula.id] = resultado.candidatas;
    }
    return { ok: true, fichas: verFichas(await guardar(nuevos), hoy), candidatas };
  });
}

/** Opciones para corregir una película a mano. */
export async function pedirCandidatas(id: string): Promise<{ ok: true; candidatas: FichaTmdb[] } | FalloDeTmdb> {
  return conTmdb(async (cliente, leer) => {
    const pelicula = buscarPelicula(await leer(), id);
    if (!pelicula) return fallo(NO_ESTA);
    return { ok: true, candidatas: await buscarCandidatas(pelicula, cliente) };
  });
}

/** Asigna a una película la ficha elegida a mano o, con null, ninguna. */
export async function elegirFicha(
  id: string,
  numero: number | null,
): Promise<{ ok: true; fichas: FichaVista[] } | FalloDeTmdb> {
  return conTmdb(async (cliente, leer, guardar, hoy) => {
    if (numero !== null && !(Number.isSafeInteger(numero) && numero > 0)) return fallo("Ese número no es correcto.");
    const pelicula = buscarPelicula(await leer(), id);
    if (!pelicula) return fallo(NO_ESTA);
    const elegida = await elegirAMano(pelicula, numero, cliente, hoy);
    if (typeof elegida === "string") return fallo(elegida);
    return { ok: true, fichas: verFichas(await guardar({ [id]: elegida }), hoy) };
  });
}

const NO_ESTA = "Esa película ya no está en tus horarios. Recarga la página.";

/** Comprueba el permiso, prepara lo que necesitan las tres acciones y explica los fallos de TMDB. */
async function conTmdb<T>(
  accion: (
    cliente: ClienteTmdb,
    leer: () => Promise<Guardado>,
    guardar: (nuevos: Record<string, IdiomaGuardado>) => Promise<Guardado>,
    hoy: string,
  ) => Promise<T | FalloDeTmdb>,
): Promise<T | FalloDeTmdb> {
  if (!(await obtenerAcceso()).permitido) {
    return { ok: false, mensaje: "Tu sesión ha caducado.", sesionCaducada: true };
  }
  const almacen = obtenerAlmacen();
  const clave = process.env.TMDB_CLAVE?.trim();
  if (!almacen || !clave) return fallo("La búsqueda en TMDB no está activada.");

  const leer = async () => {
    const guardado = leerGuardado((await almacen.leer()) ?? "");
    if (!guardado) throw new Error("No hay horarios guardados o están dañados.");
    return guardado;
  };
  const guardar = async (nuevos: Record<string, IdiomaGuardado>) => {
    // Se vuelve a leer: TMDB tarda, y mientras tanto pueden haber cambiado los horarios.
    const actual = await leer();
    const guardado = { ...actual, idiomas: { ...actual.idiomas, ...nuevos } };
    await almacen.guardar(escribirGuardado(guardado));
    return guardado;
  };
  try {
    return await accion(crearCliente(clave), leer, guardar, deMinutos(ahoraEnMadrid()).fecha);
  } catch (error) {
    if (error instanceof ErrorDeTmdb) return fallo(error.message);
    throw error;
  }
}

function buscarPelicula({ cartelera }: Guardado, id: string): Pelicula | undefined {
  return cartelera.peliculas.find((pelicula) => pelicula.id === id);
}

function fallo(mensaje: string): FalloDeTmdb {
  return { ok: false, mensaje };
}
