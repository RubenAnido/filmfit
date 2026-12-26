"use server";

import { obtenerAcceso } from "@/acceso/cartelera-permitida";
import { obtenerAlmacen } from "@/almacen/almacen";
import { ahoraEnMadrid, deMinutos } from "@/data/fechas";
import { combinar, escribirGuardado, leerGuardado, resumir, type ResumenDeCarga } from "@/data/guardado";
import { leerHorarios } from "@/data/horarios";
import { olvidarCaducadas } from "@/tmdb/actualizar";
import { verFichas, type FichaVista } from "@/tmdb/fichas";

export type ResultadoDeCarga =
  | { ok: true; resumen: ResumenDeCarga; fichas: FichaVista[] }
  | { ok: false; errores: string[]; sesionCaducada?: true };

const MAXIMO_ERRORES = 10;

/** Valida el fichero, lo une a lo guardado y lo sustituye. Con cualquier error no cambia nada. */
export async function cargarHorarios(formulario: FormData): Promise<ResultadoDeCarga> {
  if (!(await obtenerAcceso()).permitido) {
    return { ok: false, errores: ["Tu sesión ha caducado."], sesionCaducada: true };
  }
  const almacen = obtenerAlmacen();
  if (!almacen) return fallo("La carga de horarios no está activada.");

  const horarios = await leerTexto(formulario.get("horarios"));
  if (!horarios) return fallo("Elige el fichero de horarios. Debe ser un CSV en UTF-8 y no estar vacío.");
  const lectura = leerHorarios(horarios);
  if (!lectura.ok) {
    const errores = lectura.errores.map(({ linea, mensaje }) => `Línea ${linea}: ${mensaje}`);
    const resto = errores.length - MAXIMO_ERRORES;
    return fallo(...errores.slice(0, MAXIMO_ERRORES), ...(resto > 0 ? [`Y ${resto} errores más.`] : []));
  }

  const texto = await almacen.leer();
  const anterior = texto === null ? null : leerGuardado(texto);
  // Sustituirlo sin avisar podría perder los cines que no vienen en este fichero.
  if (texto !== null && !anterior) return fallo("Los horarios guardados están dañados y no se han tocado.");

  const ahora = new Date();
  const nueva = { cartelera: lectura.cartelera, recogido: fechaDelFichero(formulario.get("recogido"), ahora) };
  const hoy = deMinutos(ahoraEnMadrid(ahora)).fecha;
  const combinado = combinar(anterior, nueva, ahora);
  const guardado = {
    ...combinado,
    idiomas: olvidarCaducadas(combinado.idiomas, combinado.cartelera.peliculas, hoy),
  };
  await almacen.guardar(escribirGuardado(guardado));
  const resumen = resumir(guardado, new Set(lectura.cartelera.pases.map(({ cineId }) => cineId)));
  return { ok: true, resumen, fichas: verFichas(guardado, hoy) };
}

/** Cambia si los visitantes ven los horarios reales o los ficticios. Devuelve el error, o null si ha ido bien. */
export async function compartirHorarios(publico: boolean): Promise<string | null> {
  if (!(await obtenerAcceso()).permitido) return "Tu sesión ha caducado. Recarga la página para volver a entrar.";
  const almacen = obtenerAlmacen();
  if (!almacen) return "La carga de horarios no está activada.";
  const texto = await almacen.leer();
  if (texto === null) return "Todavía no hay horarios reales. Cárgalos antes.";
  const guardado = leerGuardado(texto);
  if (!guardado) return "Los horarios guardados están dañados y no se han tocado.";
  // Llega del navegador: solo se comparte con un sí expreso.
  await almacen.guardar(escribirGuardado({ ...guardado, publico: publico === true }));
  return null;
}

function fallo(...errores: string[]): ResultadoDeCarga {
  return { ok: false, errores };
}

async function leerTexto(fichero: FormDataEntryValue | null): Promise<string | null> {
  if (!(fichero instanceof File)) return null;
  try {
    // Con otra codificación se guardarían mal las tildes.
    return new TextDecoder("utf-8", { fatal: true }).decode(await fichero.arrayBuffer()) || null;
  } catch {
    return null;
  }
}

/** La fecha del fichero la da el navegador; si no es creíble, se usa la de la carga. */
function fechaDelFichero(valor: FormDataEntryValue | null, ahora: Date): Date {
  const fecha = new Date(typeof valor === "string" && valor !== "" ? Number(valor) : NaN);
  return fecha.getTime() > 0 && fecha <= ahora ? fecha : ahora;
}
