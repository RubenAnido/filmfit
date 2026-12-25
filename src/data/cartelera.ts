import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { leerHorarios, type Cartelera } from "./horarios";

export interface CarteleraCargada {
  cartelera: Cartelera;
  /** Fecha del fichero si los datos son reales; null si son los ficticios. */
  datosReales: Date | null;
}

let ultima: { ruta: string; modificado: number; cargada: CarteleraCargada } | undefined;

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

  // Se conserva en memoria hasta que cambia el fichero.
  if (ultima?.ruta !== ruta || ultima.modificado !== modificado) {
    const lectura = leerHorarios(readFileSync(/* turbopackIgnore: true */ ruta, "utf8"));
    if (!lectura.ok) {
      // No se recurre a los ficticios: parecería que la carga ha ido bien.
      const { linea, mensaje } = lectura.errores[0]!;
      throw new Error(`No se puede usar ${ruta}. Línea ${linea}: ${mensaje}`);
    }
    const cargada = { cartelera: lectura.cartelera, datosReales: real ? new Date(modificado) : null };
    ultima = { ruta, modificado, cargada };
  }
  return ultima.cargada;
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
