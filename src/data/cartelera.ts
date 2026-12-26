import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { leerHorarios, type Cartelera } from "./horarios";
import { distinguirDobladas, leerIdiomas, type Idiomas } from "./idiomas";

export interface CarteleraCargada {
  cartelera: Cartelera;
  /** Fecha del fichero si los datos son reales; null si son los ficticios. */
  datosReales: Date | null;
  /** Si algún idioma original viene de TMDB, que exige mencionarlo. */
  usaTmdb: boolean;
}

let ultima: { ruta: string; modificado: number; idiomasModificado: number; cargada: CarteleraCargada } | undefined;

/**
 * Cartelera con la que se planifica. Solo se puede usar en el servidor.
 *
 * Los datos reales se usan únicamente con `npm run dev`. La versión compilada, que es la que
 * se despliega, usa siempre los ficticios: no puede haber datos reales sin inicio de sesión.
 */
export function cargarCartelera(
  carpetaDeDatos = join(process.cwd(), "data"),
  permitirReales = process.env.NODE_ENV === "development",
): CarteleraCargada {
  const real = permitirReales ? ultimoCsv(join(carpetaDeDatos, "real")) : null;
  const ruta = real ?? join(carpetaDeDatos, "demo", "horarios.csv");
  // Sin estas marcas, Next.js empaquetaría todo el proyecto al desplegar. No bastan para dejar
  // fuera data/real: eso lo garantiza la exclusión de next.config.ts.
  const modificado = statSync(/* turbopackIgnore: true */ ruta).mtimeMs;
  // Lo escribe `npm run tmdb`. Es opcional: sin él, no se distingue el cine español del doblado.
  const rutaIdiomas = join(dirname(ruta), "idiomas.json");
  const idiomasModificado = statSync(/* turbopackIgnore: true */ rutaIdiomas, { throwIfNoEntry: false })?.mtimeMs ?? 0;

  // Se conserva en memoria hasta que cambia alguno de los dos ficheros.
  if (ultima?.ruta !== ruta || ultima.modificado !== modificado || ultima.idiomasModificado !== idiomasModificado) {
    const lectura = leerHorarios(readFileSync(/* turbopackIgnore: true */ ruta, "utf8"));
    if (!lectura.ok) {
      // No se recurre a los ficticios: parecería que la carga ha ido bien.
      const { linea, mensaje } = lectura.errores[0]!;
      throw new Error(`No se puede usar ${ruta}. Línea ${linea}: ${mensaje}`);
    }
    const idiomas = idiomasModificado ? cargarIdiomas(rutaIdiomas) : {};
    const cargada = {
      cartelera: distinguirDobladas(lectura.cartelera, idiomas),
      datosReales: real ? new Date(modificado) : null,
      usaTmdb: lectura.cartelera.peliculas.some(({ id }) => (idiomas[id]?.tmdbId ?? null) !== null),
    };
    ultima = { ruta, modificado, idiomasModificado, cargada };
  }
  return ultima.cargada;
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
