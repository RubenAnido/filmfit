import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { CINES } from "./cines";
import type { Guardado } from "./guardado";
import { leerHorarios, type Cartelera } from "./horarios";
import { guardadoDe, identificarVersiones, leerIdiomas, nombrarPaises, type Idiomas } from "./idiomas";

export interface CarteleraCargada {
  cartelera: Cartelera;
  /** Cuándo se recogieron si los datos son reales; null si son los ficticios. */
  datosReales: Date | null;
  /** Cartel en TMDB de cada película que lo tiene, por su identificador. */
  carteles: Readonly<Record<string, string>>;
  /** Países de origen de cada película que los tiene, ya con su nombre. */
  paises: Readonly<Record<string, string>>;
  /** Cines con horarios más antiguos que los demás, porque no venían en la última carga. */
  atrasados: { cine: string; recogido: Date }[];
  /** Cambia cuando cambian los datos. */
  huella: string;
  /** Si algún dato viene de TMDB, que exige mencionarlo. */
  usaTmdb: boolean;
}

/** Lo último leído de cada fichero: propietario y visitantes usan carteleras distintas a la vez. */
const leidas = new Map<string, { modificado: number; idiomasModificado: number; cargada: CarteleraCargada }>();

/**
 * Cartelera con la que se planifica. Solo se puede usar en el servidor.
 *
 * No comprueba permisos: la web debe pasar siempre por `@/acceso/cartelera-permitida`.
 */
export function cargarCartelera(
  carpetaDeDatos = join(process.cwd(), "data"),
  permitirReales = false,
): CarteleraCargada {
  const real = permitirReales ? ultimoCsv(join(carpetaDeDatos, "real")) : null;
  const ruta = real ?? join(carpetaDeDatos, "demo", "horarios.csv");
  // Sin estas marcas, Next.js empaquetaría todo el proyecto al desplegar. No bastan para dejar
  // fuera data/real: eso lo garantiza la exclusión de next.config.ts.
  const modificado = statSync(/* turbopackIgnore: true */ ruta).mtimeMs;
  // Es opcional: sin él, no se distingue el cine español del doblado.
  const rutaIdiomas = join(dirname(ruta), "idiomas.json");
  const idiomasModificado = statSync(/* turbopackIgnore: true */ rutaIdiomas, { throwIfNoEntry: false })?.mtimeMs ?? 0;

  // Se conserva en memoria hasta que cambia alguno de los dos ficheros.
  const leida = leidas.get(ruta);
  if (leida?.modificado === modificado && leida.idiomasModificado === idiomasModificado) return leida.cargada;

  const lectura = leerHorarios(readFileSync(/* turbopackIgnore: true */ ruta, "utf8"));
  if (!lectura.ok) {
    // No se recurre a los ficticios: parecería que la carga ha ido bien.
    const { linea, mensaje } = lectura.errores[0]!;
    throw new Error(`No se puede usar ${ruta}. Línea ${linea}: ${mensaje}`);
  }
  const idiomas = idiomasModificado ? cargarIdiomas(rutaIdiomas) : {};
  const cargada = {
    cartelera: identificarVersiones(lectura.cartelera, idiomas),
    datosReales: real ? new Date(modificado) : null,
    ...datosDeFichas(lectura.cartelera, idiomas),
    atrasados: [],
    huella: `${modificado}-${idiomasModificado}`,
    usaTmdb: hayDatosDeTmdb(lectura.cartelera, idiomas),
  };
  leidas.set(ruta, { modificado, idiomasModificado, cargada });
  return cargada;
}

/** Los horarios que ha cargado el propietario, listos para usar. */
export function prepararGuardado({ cartelera, idiomas, recogidos, cargado }: Guardado): CarteleraCargada {
  const ultimo = Math.max(...Object.values(recogidos).map((fecha) => fecha.getTime()));
  return {
    cartelera: identificarVersiones(cartelera, idiomas),
    datosReales: new Date(ultimo),
    ...datosDeFichas(cartelera, idiomas),
    atrasados: CINES.flatMap(({ id, nombre }) => {
      const recogido = recogidos[id];
      return recogido && recogido.getTime() < ultimo ? [{ cine: nombre, recogido }] : [];
    }),
    huella: cargado.toISOString(),
    usaTmdb: hayDatosDeTmdb(cartelera, idiomas),
  };
}

function datosDeFichas({ peliculas }: Cartelera, idiomas: Idiomas): Pick<CarteleraCargada, "carteles" | "paises"> {
  const carteles: Record<string, string> = {};
  const paises: Record<string, string> = {};
  for (const pelicula of peliculas) {
    const guardado = guardadoDe(pelicula, idiomas);
    if (guardado?.cartel) carteles[pelicula.id] = guardado.cartel;
    const nombres = nombrarPaises(guardado?.paises ?? []);
    if (nombres) paises[pelicula.id] = nombres;
  }
  return { carteles, paises };
}

function hayDatosDeTmdb({ peliculas }: Cartelera, idiomas: Idiomas): boolean {
  return peliculas.some(({ id }) => (idiomas[id]?.tmdbId ?? null) !== null);
}

/** Un fichero dañado no impide usar la cartelera: solo se deja de distinguir lo doblado. */
function cargarIdiomas(ruta: string): Idiomas {
  const idiomas = leerIdiomas(readFileSync(/* turbopackIgnore: true */ ruta, "utf8"));
  if (!idiomas) console.warn(`No se puede leer ${ruta}: no se distinguirá el cine español del doblado.`);
  return idiomas ?? {};
}

/** El CSV más reciente de la carpeta, o null si no hay ninguno. */
function ultimoCsv(carpeta: string): string | null {
  if (!existsSync(carpeta)) return null;
  const ficheros = readdirSync(carpeta)
    .filter((nombre) => nombre.toLowerCase().endsWith(".csv"))
    .map((nombre) => join(carpeta, nombre))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  return ficheros[0] ?? null;
}
