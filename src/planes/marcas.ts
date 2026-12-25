import type { Marca } from "@/engine/tipos";

/** Marca guardada y último momento, en milisegundos, en que su película estaba en cartelera. */
interface MarcaGuardada {
  marca: Marca;
  vista: number;
}

/** Todas las marcas del usuario, también las de películas que ahora no están en cartelera. */
export type MarcasGuardadas = Readonly<Record<string, MarcaGuardada>>;

const DIA = 86_400_000;
/** Tiempo que se recuerda la marca de una película que ha salido de cartelera. */
const CADUCIDAD = 60 * DIA;
/** Permite cambiar el formato en el futuro sin interpretar mal lo guardado. */
const VERSION = 1;

/** Interpreta lo guardado. Lo que falte o esté dañado se ignora: nunca impide usar la aplicación. */
export function leerMarcas(texto: string | null): MarcasGuardadas {
  let datos: unknown;
  try {
    datos = JSON.parse(texto ?? "null");
  } catch {
    return {};
  }
  if (!esObjeto(datos) || datos.version !== VERSION || !esObjeto(datos.marcas)) return {};
  return Object.fromEntries(
    Object.entries(datos.marcas).filter((entrada): entrada is [string, MarcaGuardada] => esMarcaGuardada(entrada[1])),
  );
}

export function escribirMarcas(marcas: MarcasGuardadas): string {
  return JSON.stringify({ version: VERSION, marcas });
}

/** Pone, cambia o quita (con null) la marca de una película en cartelera. */
export function ponerMarca(guardadas: MarcasGuardadas, id: string, marca: Marca | null, ahora: number): MarcasGuardadas {
  if (marca) return { ...guardadas, [id]: { marca, vista: ahora } };
  return Object.fromEntries(Object.entries(guardadas).filter(([otra]) => otra !== id));
}

/**
 * Anota qué películas siguen en cartelera y olvida las que llevan demasiado fuera. Devuelve
 * el mismo objeto si no hay nada que guardar; la fecha se refresca como mucho una vez al día.
 */
export function ponerAlDia(guardadas: MarcasGuardadas, enCartelera: ReadonlySet<string>, ahora: number): MarcasGuardadas {
  let cambia = false;
  const nuevas: Record<string, MarcaGuardada> = {};
  for (const [id, guardada] of Object.entries(guardadas)) {
    if (enCartelera.has(id) && ahora - guardada.vista >= DIA) {
      nuevas[id] = { ...guardada, vista: ahora };
      cambia = true;
    } else if (!enCartelera.has(id) && ahora - guardada.vista > CADUCIDAD) {
      cambia = true;
    } else {
      nuevas[id] = guardada;
    }
  }
  return cambia ? nuevas : guardadas;
}

/** Marcas de las películas en cartelera: las únicas que se muestran, cuentan y se planifican. */
export function marcasEnCartelera(guardadas: MarcasGuardadas, enCartelera: ReadonlySet<string>): Record<string, Marca> {
  return Object.fromEntries(
    Object.entries(guardadas)
      .filter(([id]) => enCartelera.has(id))
      .map(([id, { marca }]) => [id, marca]),
  );
}

function esMarcaGuardada(valor: unknown): valor is MarcaGuardada {
  return (
    esObjeto(valor) &&
    (valor.marca === "imprescindible" || valor.marca === "me-apetece") &&
    typeof valor.vista === "number"
  );
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}
