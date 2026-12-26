import type { Pase } from "@/engine/tipos";
import { CINES } from "./cines";
import { escribirCsv, separarCsv } from "./csv";
import { aMinutos, deMinutos, esFecha } from "./fechas";
import type { IdiomaGuardado } from "./idiomas";

const COLUMNAS = [
  "cine_id",
  "fecha",
  "hora",
  "pelicula_id",
  "titulo",
  "director",
  "fecha_estreno_es",
  "duracion_min",
  "version",
  "formato",
] as const;
type Columna = (typeof COLUMNAS)[number];

const IDS_DE_CINES = CINES.map((cine) => cine.id);

/**
 * Los cines solo marcan VOSE y VO. Lo demás llega SIN_MARCA y, al conocer el origen de la película,
 * pasa a ESPAÑOLA, EN_ESPAÑOL (de otro país, sin doblar) o DOBLADA (ver `aplicarFichas`).
 */
export type Version = "VOSE" | "VO" | "SIN_MARCA" | "ESPAÑOLA" | "EN_ESPAÑOL" | "DOBLADA";

/** Lo que puede indicar el fichero de horarios. */
const VERSIONES: ReadonlyMap<string, Version> = new Map([
  ["VOSE", "VOSE"],
  ["VO", "VO"],
  ["", "SIN_MARCA"],
  // De ficheros anteriores, que siguen guardados.
  ["CASTELLANO", "SIN_MARCA"],
  ["DOBLADA", "DOBLADA"],
]);

export interface Pelicula {
  id: string;
  /** El que le da el cine. */
  titulo: string;
  /** Vacío si la fuente no lo indica. */
  director: string;
  /** AAAA-MM-DD, o vacío si la fuente no lo indica. */
  fechaEstreno: string;
  /** Lo que se sabe de ella por TMDB, si se sabe algo (ver `aplicarFichas`). */
  ficha?: IdiomaGuardado;
}

/** Pase del motor más los datos que solo necesita la pantalla. */
export interface PaseDeCartelera extends Pase {
  version: Version;
  formato: string;
}

export interface Cartelera {
  peliculas: Pelicula[];
  pases: PaseDeCartelera[];
}

export interface ErrorDeHorarios {
  linea: number;
  mensaje: string;
}

export type LecturaDeHorarios =
  | { ok: true; cartelera: Cartelera }
  | { ok: false; errores: ErrorDeHorarios[] };

/**
 * Lee el fichero de horarios. Es todo o nada: con un solo error no se devuelve ningún
 * pase, para no planificar con una cartelera incompleta sin saberlo.
 */
export function leerHorarios(texto: string): LecturaDeHorarios {
  const csv = separarCsv(texto);
  if ("lineaConError" in csv) {
    return fallo(csv.lineaConError, "Hay unas comillas sin cerrar o mal colocadas.");
  }
  const [cabecera, ...filas] = csv.filas;
  if (!cabecera) return fallo(1, "El fichero está vacío.");
  const faltan = COLUMNAS.filter((columna) => !cabecera.campos.includes(columna));
  if (faltan.length > 0) return fallo(cabecera.linea, `Faltan columnas: ${faltan.join(", ")}.`);
  if (filas.length === 0) return fallo(cabecera.linea, "El fichero no contiene pases.");

  const posiciones = Object.fromEntries(
    COLUMNAS.map((columna) => [columna, cabecera.campos.indexOf(columna)]),
  ) as Record<Columna, number>;
  const errores: ErrorDeHorarios[] = [];
  const peliculas = new Map<string, Pelicula>();
  const pases = new Map<string, PaseDeCartelera>();

  for (const { linea, campos } of filas) {
    if (campos.length !== cabecera.campos.length) {
      const mensaje = `Tiene ${campos.length} campos y deberían ser ${cabecera.campos.length}.`;
      errores.push({ linea, mensaje });
      continue;
    }
    const valor = (columna: Columna) => campos[posiciones[columna]]!.trim();
    const mensajes = comprobarFila(valor);
    if (mensajes.length > 0) {
      errores.push(...mensajes.map((mensaje) => ({ linea, mensaje })));
      continue;
    }

    const peliculaId = valor("pelicula_id");
    if (!peliculas.has(peliculaId)) {
      peliculas.set(peliculaId, {
        id: peliculaId,
        titulo: valor("titulo"),
        director: valor("director"),
        fechaEstreno: valor("fecha_estreno_es"),
      });
    }
    // El identificador sale de los datos: una línea repetida no crea otro pase.
    const version = VERSIONES.get(valor("version"))!;
    const id = [valor("cine_id"), valor("fecha"), valor("hora"), peliculaId, version, valor("formato")].join("_");
    pases.set(id, {
      id,
      peliculaId,
      cineId: valor("cine_id"),
      inicio: aMinutos(valor("fecha"), valor("hora"))!,
      duracion: Number(valor("duracion_min")),
      version,
      formato: valor("formato"),
    });
  }

  if (errores.length > 0) return { ok: false, errores };
  return { ok: true, cartelera: { peliculas: [...peliculas.values()], pases: [...pases.values()] } };
}

/** Título que se muestra. El cine añade "(re)" al de las reposiciones: se separa para decirlo con palabras. */
export function tituloVisible({ titulo, ficha }: Pelicula): { titulo: string; reposicion: boolean } {
  const limpio = titulo.replace(/\s+\(re\)$/i, "");
  return { titulo: ficha?.detalles?.titulo || limpio, reposicion: limpio !== titulo };
}

/** Operación inversa de `leerHorarios`, para guardar horarios recién leídos. */
export function escribirHorarios({ peliculas, pases }: Cartelera): string {
  const porId = new Map(peliculas.map((pelicula) => [pelicula.id, pelicula]));
  const filas = pases.map((pase) => {
    const { fecha, hora } = deMinutos(pase.inicio);
    const { titulo, director, fechaEstreno } = porId.get(pase.peliculaId)!;
    const valores: Record<Columna, string> = {
      cine_id: pase.cineId,
      fecha,
      hora,
      pelicula_id: pase.peliculaId,
      titulo,
      director,
      fecha_estreno_es: fechaEstreno,
      duracion_min: String(pase.duracion),
      version: pase.version === "SIN_MARCA" ? "" : pase.version,
      formato: pase.formato,
    };
    return COLUMNAS.map((columna) => valores[columna]);
  });
  return escribirCsv([[...COLUMNAS], ...filas]);
}

function fallo(linea: number, mensaje: string): LecturaDeHorarios {
  return { ok: false, errores: [{ linea, mensaje }] };
}

function comprobarFila(valor: (columna: Columna) => string): string[] {
  const mensajes: string[] = [];
  const exigir = (correcto: boolean, columna: Columna, esperado: string) => {
    if (!correcto) mensajes.push(`${columna}: "${valor(columna)}" no es válido; ${esperado}.`);
  };

  exigir(IDS_DE_CINES.includes(valor("cine_id")), "cine_id", `debe ser ${IDS_DE_CINES.join(", ")}`);
  exigir(esFecha(valor("fecha")), "fecha", "debe ser una fecha AAAA-MM-DD");
  exigir(aMinutos("2000-01-01", valor("hora")) !== null, "hora", "debe ser HH:MM, de 00:00 a 23:59");
  exigir(valor("pelicula_id") !== "", "pelicula_id", "es obligatorio");
  exigir(valor("titulo") !== "", "titulo", "es obligatorio");
  exigir(
    valor("fecha_estreno_es") === "" || esFecha(valor("fecha_estreno_es")),
    "fecha_estreno_es",
    "debe ser una fecha AAAA-MM-DD o ir vacía",
  );
  exigir(/^[1-9]\d{0,2}$/.test(valor("duracion_min")), "duracion_min", "debe ser un entero de 1 a 999");
  exigir(VERSIONES.has(valor("version")), "version", "debe ser VOSE o VO, o ir vacía");
  return mensajes;
}
