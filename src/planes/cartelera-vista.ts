import { CINES } from "@/data/cines";
import { deMinutos } from "@/data/fechas";
import { tituloVisible, type Cartelera, type PaseDeCartelera, type Version } from "@/data/horarios";
import { nombrarPaises } from "@/data/idiomas";
import { MINUTOS_POR_DIA } from "@/engine/huecos";
import { normalizar } from "@/tmdb/emparejar";

export interface Proyeccion {
  /** AAAA-MM-DD */
  fecha: string;
  version: Version;
  cineId: string;
}

/** Lo que se ve de cada película en la lista. */
export interface PeliculaVista {
  id: string;
  titulo: string;
  /** Vuelve a los cines después de su estreno. */
  reposicion: boolean;
  director: string;
  duracionMin: number;
  /** Países de origen, o vacío si no se conocen. */
  paises: string;
  /** Parte final de la dirección de su cartel en TMDB, o null si no tiene. */
  cartel: string | null;
  /** Combinaciones distintas de fecha, versión y cine: lo justo para filtrar la lista en el navegador. */
  proyecciones: Proyeccion[];
}

/** Lo que solo se ve al abrir la película. Cada dato va vacío si no se conoce. */
export interface DetallesVista {
  argumento: string;
  ano: string;
  generos: string;
  /** AAAA-MM-DD */
  estrenoEnEspana: string;
  /** El título del cine, solo si es otro: hace falta para encontrarla al comprar la entrada. */
  tituloEnElCine: string;
}

/** Pases de una película en un día, por cine. */
export interface DiaDePases {
  /** AAAA-MM-DD */
  fecha: string;
  cines: { id: string; nombre: string; pases: { id: string; hora: string; version: Version; formato: string }[] }[];
}

/** Películas por orden alfabético, cada una una sola vez. */
export function resumirPeliculas({ peliculas, pases }: Cartelera): PeliculaVista[] {
  const porPelicula = Map.groupBy(pases, ({ peliculaId }) => peliculaId);
  return peliculas
    .map((pelicula) => {
      const { id, director, ficha } = pelicula;
      const suyos = porPelicula.get(id) ?? [];
      return {
        id,
        ...tituloVisible(pelicula),
        director,
        // Una proyección especial puede durar algún minuto más: se muestra la mayor.
        duracionMin: Math.max(0, ...suyos.map((pase) => pase.duracion)),
        paises: nombrarPaises(ficha?.paises ?? []),
        cartel: ficha?.cartel ?? null,
        proyecciones: proyeccionesDistintas(suyos),
      };
    })
    .sort((a, b) => ORDEN_ALFABETICO.compare(a.titulo, b.titulo));
}

const ORDEN_ALFABETICO = new Intl.Collator("es", { sensitivity: "base" });

function proyeccionesDistintas(pases: PaseDeCartelera[]): Proyeccion[] {
  const distintas = new Map<string, Proyeccion>();
  for (const { inicio, version, cineId } of pases) {
    const clave = `${Math.floor(inicio / MINUTOS_POR_DIA)} ${version} ${cineId}`;
    if (!distintas.has(clave)) distintas.set(clave, { fecha: deMinutos(inicio).fecha, version, cineId });
  }
  return [...distintas.values()];
}

/** null si la película no tiene ficha. */
export function detallesDePelicula({ peliculas }: Cartelera, peliculaId: string): DetallesVista | null {
  const pelicula = peliculas.find(({ id }) => id === peliculaId);
  const detalles = pelicula?.ficha?.detalles;
  if (!detalles) return null;
  const delCine = tituloVisible({ ...pelicula, ficha: undefined }).titulo;
  const mismoTitulo = normalizar(delCine) === normalizar(tituloVisible(pelicula).titulo);
  return {
    argumento: detalles.argumento,
    ano: detalles.estreno.slice(0, 4),
    generos: detalles.generos.join(", "),
    estrenoEnEspana: detalles.estrenoEnEspana,
    tituloEnElCine: mismoTitulo ? "" : delCine,
  };
}

/** Todos los pases de una película, por fecha, cine y hora. */
export function pasesDePelicula({ pases }: Cartelera, peliculaId: string): DiaDePases[] {
  const suyos = pases
    .filter((pase) => pase.peliculaId === peliculaId)
    .sort((a, b) => a.inicio - b.inicio)
    .map((pase) => ({ ...pase, ...deMinutos(pase.inicio) }));

  return [...Map.groupBy(suyos, ({ fecha }) => fecha)].map(([fecha, delDia]) => ({
    fecha,
    cines: CINES.map(({ id, nombre }) => ({
      id,
      nombre,
      pases: delDia
        .filter(({ cineId }) => cineId === id)
        .map((pase) => ({
          id: pase.id,
          hora: pase.hora,
          version: pase.version,
          formato: pase.formato === "estandar" ? "" : pase.formato.split("+").join(" "),
        })),
    })).filter((cine) => cine.pases.length > 0),
  }));
}
