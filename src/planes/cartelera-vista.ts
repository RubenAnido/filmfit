import { CINES } from "@/data/cines";
import { deMinutos } from "@/data/fechas";
import { tituloVisible, type Cartelera, type PaseDeCartelera, type Version } from "@/data/horarios";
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
export function resumirPeliculas(
  { peliculas, pases }: Cartelera,
  { carteles = {}, paises = {} }: Partial<Record<"carteles" | "paises", Readonly<Record<string, string>>>> = {},
): PeliculaVista[] {
  const porPelicula = new Map<string, PaseDeCartelera[]>();
  for (const pase of pases) {
    const suyos = porPelicula.get(pase.peliculaId);
    if (suyos) suyos.push(pase);
    else porPelicula.set(pase.peliculaId, [pase]);
  }
  return peliculas
    .map((pelicula) => {
      const { id, director } = pelicula;
      const suyos = porPelicula.get(id) ?? [];
      return {
        id,
        ...tituloVisible(pelicula),
        director,
        // Una proyección especial puede durar algún minuto más: se muestra la mayor.
        duracionMin: Math.max(0, ...suyos.map((pase) => pase.duracion)),
        paises: paises[id] ?? "",
        cartel: carteles[id] ?? null,
        proyecciones: [
          ...new Map(
            suyos.map(({ inicio, version, cineId }) => {
              const { fecha } = deMinutos(inicio);
              return [`${fecha} ${version} ${cineId}`, { fecha, version, cineId }] as const;
            }),
          ).values(),
        ],
      };
    })
    .sort((a, b) => a.titulo.localeCompare(b.titulo, "es", { sensitivity: "base" }));
}

/** null si la película no tiene ficha. */
export function detallesDePelicula({ peliculas }: Cartelera, peliculaId: string): DetallesVista | null {
  const pelicula = peliculas.find(({ id }) => id === peliculaId);
  if (!pelicula?.detalles) return null;
  const { detalles, ...sinFicha } = pelicula;
  const delCine = tituloVisible(sinFicha).titulo;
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
  const suyos = pases.filter((pase) => pase.peliculaId === peliculaId).sort((a, b) => a.inicio - b.inicio);
  const fechas = [...new Set(suyos.map((pase) => deMinutos(pase.inicio).fecha))];

  return fechas.map((fecha) => ({
    fecha,
    cines: CINES.map((cine) => ({
      id: cine.id,
      nombre: cine.nombre,
      pases: suyos
        .filter((pase) => pase.cineId === cine.id && deMinutos(pase.inicio).fecha === fecha)
        .map((pase) => ({
          id: pase.id,
          hora: deMinutos(pase.inicio).hora,
          version: pase.version,
          formato: pase.formato === "estandar" ? "" : pase.formato.split("+").join(" "),
        })),
    })).filter((cine) => cine.pases.length > 0),
  }));
}
