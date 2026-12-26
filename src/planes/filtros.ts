import { CINES } from "@/data/cines";
import type { Version } from "@/data/horarios";
import type { DiaDePases, PeliculaVista } from "./cartelera-vista";
import { VERSIONES } from "./versiones";

/** Qué pases interesan. Los que elige el usuario tienen al menos un valor en cada lista. */
export interface Filtros {
  versiones: Version[];
  /** Identificadores de cines. */
  cines: string[];
}

const IDS_DE_CINES = CINES.map((cine) => cine.id);

export const FILTROS_POR_DEFECTO: Filtros = {
  versiones: VERSIONES.filter((version) => version !== "DOBLADA"),
  cines: IDS_DE_CINES,
};

/** Permite cambiar el formato sin interpretar mal lo guardado. */
const VERSION_DEL_FORMATO = 3;

/** En qué se ha dividido cada versión de los formatos 1 y 2: quien la tenía activada sigue viendo lo mismo. */
const VERSIONES_ANTERIORES: Record<string, Version[]> = {
  VOSE: ["VOSE", "VO"],
  ESPAÑOLA: ["ESPAÑOLA", "EN_ESPAÑOL"],
  CASTELLANO: ["SIN_MARCA"],
  DOBLADA: ["DOBLADA"],
};

/** Interpreta lo guardado en el navegador. Lo que falte o esté dañado toma su valor por defecto. */
export function leerFiltros(texto: string | null): Filtros {
  let datos: unknown;
  try {
    datos = JSON.parse(texto ?? "null");
  } catch {
    return FILTROS_POR_DEFECTO;
  }
  if (!esObjeto(datos) || ![1, 2, VERSION_DEL_FORMATO].includes(datos.version as number)) return FILTROS_POR_DEFECTO;
  return {
    versiones: conocidos(actualizarVersiones(datos), VERSIONES) ?? FILTROS_POR_DEFECTO.versiones,
    cines: conocidos(datos.cines, IDS_DE_CINES) ?? FILTROS_POR_DEFECTO.cines,
  };
}

function actualizarVersiones({ version, versiones }: Record<string, unknown>): unknown {
  if (version === VERSION_DEL_FORMATO || !Array.isArray(versiones)) return versiones;
  // En el 1, «Castellano» incluía el cine español.
  const anteriores = version === 1 && versiones.includes("CASTELLANO") ? [...versiones, "ESPAÑOLA"] : versiones;
  return Object.entries(VERSIONES_ANTERIORES).flatMap(([anterior, nuevas]) => (anteriores.includes(anterior) ? nuevas : []));
}

export function escribirFiltros({ versiones, cines }: Filtros): string {
  return JSON.stringify({ version: VERSION_DEL_FORMATO, versiones, cines });
}

/** Comprueba unos filtros llegados del navegador: valores conocidos y al menos uno de cada. */
export function validarFiltros(valor: unknown): Filtros | null {
  if (!esObjeto(valor)) return null;
  const versiones = conocidos(valor.versiones, VERSIONES);
  const cines = conocidos(valor.cines, IDS_DE_CINES);
  const todosConocidos = (lista: unknown, validos: unknown[]) =>
    Array.isArray(lista) && lista.every((elemento) => validos.includes(elemento));
  if (!versiones || !cines) return null;
  if (!todosConocidos(valor.versiones, VERSIONES) || !todosConocidos(valor.cines, IDS_DE_CINES)) return null;
  return { versiones, cines };
}

/** Idiomas y cines con algún pase: los demás no se ofrecen. No dependen de los filtros activos. */
export function opcionesDisponibles(peliculas: PeliculaVista[]): Filtros {
  const proyecciones = peliculas.flatMap((pelicula) => pelicula.proyecciones);
  return {
    versiones: VERSIONES.filter((version) => proyecciones.some((proyeccion) => proyeccion.version === version)),
    cines: IDS_DE_CINES.filter((id) => proyecciones.some((proyeccion) => proyeccion.cineId === id)),
  };
}

/** Activa o desactiva un valor, en el orden de `todos`. El último activo no se puede desactivar. */
export function alternar<T>(activos: T[], valor: T, todos: T[]): T[] {
  const nuevos = todos.filter((otro) => (otro === valor ? !activos.includes(otro) : activos.includes(otro)));
  return nuevos.length > 0 ? nuevos : activos;
}

export function cumpleFiltros(pase: { version: Version; cineId: string }, { versiones, cines }: Filtros): boolean {
  return versiones.includes(pase.version) && cines.includes(pase.cineId);
}

/** Fechas con algún pase, en orden. */
export function fechasDe(peliculas: PeliculaVista[]): string[] {
  return [...new Set(peliculas.flatMap(({ proyecciones }) => proyecciones.map(({ fecha }) => fecha)))].sort();
}

/**
 * Versiones y número de cines en los que se puede ver una película con estos filtros.
 * La fecha va aparte porque solo afecta a la lista; null son todos los días.
 */
export function disponibilidad(
  { proyecciones }: PeliculaVista,
  filtros: Filtros,
  fecha: string | null,
): { versiones: Version[]; cines: number } {
  const visibles = proyecciones.filter(
    (proyeccion) => cumpleFiltros(proyeccion, filtros) && (!fecha || proyeccion.fecha === fecha),
  );
  return {
    versiones: VERSIONES.filter((version) => visibles.some((proyeccion) => proyeccion.version === version)),
    cines: new Set(visibles.map((proyeccion) => proyeccion.cineId)).size,
  };
}

/** Deja solo los pases que cumplen los filtros, sin días ni cines vacíos. Sin `soloFecha`, todos los días. */
export function filtrarDias(dias: DiaDePases[], filtros: Filtros, soloFecha: string | null = null): DiaDePases[] {
  return dias
    .filter(({ fecha }) => !soloFecha || fecha === soloFecha)
    .map(({ fecha, cines }) => ({
      fecha,
      cines: cines
        .map((cine) => ({
          ...cine,
          pases: cine.pases.filter(({ version }) => cumpleFiltros({ version, cineId: cine.id }, filtros)),
        }))
        .filter((cine) => cine.pases.length > 0),
    }))
    .filter((dia) => dia.cines.length > 0);
}

/** Valores conocidos de una lista, en su orden habitual y sin repetir; null si no hay ninguno. */
function conocidos<T>(lista: unknown, validos: T[]): T[] | null {
  if (!Array.isArray(lista)) return null;
  const encontrados = validos.filter((valido) => lista.includes(valido));
  return encontrados.length > 0 ? encontrados : null;
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}
