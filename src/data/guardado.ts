import { CINES } from "./cines";
import { deMinutos } from "./fechas";
import { escribirHorarios, leerHorarios, type Cartelera } from "./horarios";
import { distinguirDobladas, escribirIdiomas, leerIdiomas, type Idiomas } from "./idiomas";

/**
 * Horarios reales que ha cargado el propietario. Se guarda todo en un solo documento: así cada
 * carga sustituye a la anterior de una vez y nunca queda a medias.
 */
export interface Guardado {
  /** Tal como vienen en los ficheros: el idioma se aplica al usarlos. */
  cartelera: Cartelera;
  idiomas: Idiomas;
  /** Cuándo se recogieron los horarios de cada cine que tiene datos. */
  recogidos: Readonly<Record<string, Date>>;
  cargado: Date;
  /** Si los visitantes ven estos horarios en lugar de los ficticios. */
  publico: boolean;
}

/** Resultado de una carga, listo para mostrar. */
export interface ResumenDeCarga {
  cines: {
    nombre: string;
    pases: number;
    /** Primer y último día con pases, AAAA-MM-DD. */
    desde: string;
    hasta: string;
    /** Si el fichero no lo traía y siguen los datos anteriores, cuándo se recogieron. */
    conservadoDe: Date | null;
  }[];
  /** Cines sin horarios ni en el fichero ni de antes. */
  sinDatos: string[];
  peliculas: number;
  /** Películas con pases en castellano de las que no se sabe si están dobladas. */
  sinConfirmar: number;
}

/** Permite cambiar el formato en el futuro sin interpretar mal lo guardado. */
const VERSION = 1;

export function escribirGuardado({ cartelera, idiomas, recogidos, cargado, publico }: Guardado): string {
  const documento = {
    version: VERSION,
    cargado: cargado.toISOString(),
    publico,
    recogidos: Object.fromEntries(Object.entries(recogidos).map(([cine, fecha]) => [cine, fecha.toISOString()])),
    horarios: escribirHorarios(cartelera),
    idiomas: escribirIdiomas(idiomas),
  };
  return `${JSON.stringify(documento, null, 2)}\n`;
}

/** Devuelve null si no tiene el formato esperado. */
export function leerGuardado(texto: string): Guardado | null {
  try {
    const datos = JSON.parse(texto);
    if (datos.version !== VERSION) return null;
    const lectura = leerHorarios(datos.horarios);
    const idiomas = leerIdiomas(datos.idiomas);
    const cargado = new Date(datos.cargado);
    const recogidos = Object.fromEntries(
      Object.entries(datos.recogidos as Record<string, string>).map(([cine, fecha]) => [cine, new Date(fecha)]),
    );
    if (!lectura.ok || !idiomas) return null;
    if (lectura.cartelera.pases.some(({ cineId }) => !recogidos[cineId])) return null;
    if ([cargado, ...Object.values(recogidos)].some((fecha) => Number.isNaN(fecha.getTime()))) return null;
    // Lo guardado antes de existir esta opción no la tiene: solo es público si se dijo expresamente.
    return { cartelera: lectura.cartelera, idiomas, recogidos, cargado, publico: datos.publico === true };
  } catch {
    return null;
  }
}

/**
 * Añade una carga nueva a lo guardado. Los cines que trae el fichero se sustituyen enteros, para
 * que desaparezcan los pases anulados; los que faltan conservan lo que tenían.
 */
export function combinar(
  anterior: Guardado | null,
  nueva: { cartelera: Cartelera; idiomas: Idiomas; recogido: Date },
  ahora: Date,
): Guardado {
  const traidos = new Set(nueva.cartelera.pases.map(({ cineId }) => cineId));
  const conservados = anterior?.cartelera.pases.filter(({ cineId }) => !traidos.has(cineId)) ?? [];
  const usadas = new Set(conservados.map(({ peliculaId }) => peliculaId));
  const recientes = new Set(nueva.cartelera.peliculas.map(({ id }) => id));
  const peliculasConservadas =
    anterior?.cartelera.peliculas.filter(({ id }) => usadas.has(id) && !recientes.has(id)) ?? [];

  return {
    cartelera: {
      peliculas: [...nueva.cartelera.peliculas, ...peliculasConservadas],
      pases: [...nueva.cartelera.pases, ...conservados],
    },
    idiomas: { ...anterior?.idiomas, ...nueva.idiomas },
    recogidos: {
      ...anterior?.recogidos,
      ...Object.fromEntries([...traidos].map((cine) => [cine, nueva.recogido])),
    },
    cargado: ahora,
    publico: anterior?.publico ?? false,
  };
}

/** @param traidos cines que venían en el fichero */
export function resumir({ cartelera, idiomas, recogidos }: Guardado, traidos: ReadonlySet<string>): ResumenDeCarga {
  const { pases } = distinguirDobladas(cartelera, idiomas);
  const deCadaCine = CINES.map((cine) => ({ ...cine, pases: pases.filter(({ cineId }) => cineId === cine.id) }));
  return {
    cines: deCadaCine
      .filter((cine) => cine.pases.length > 0)
      .map((cine) => {
        const fechas = cine.pases.map(({ inicio }) => deMinutos(inicio).fecha).sort();
        return {
          nombre: cine.nombre,
          pases: cine.pases.length,
          desde: fechas[0]!,
          hasta: fechas.at(-1)!,
          conservadoDe: traidos.has(cine.id) ? null : recogidos[cine.id]!,
        };
      }),
    sinDatos: deCadaCine.filter((cine) => cine.pases.length === 0).map(({ nombre }) => nombre),
    peliculas: cartelera.peliculas.length,
    sinConfirmar: new Set(pases.filter(({ version }) => version === "CASTELLANO").map(({ peliculaId }) => peliculaId)).size,
  };
}
