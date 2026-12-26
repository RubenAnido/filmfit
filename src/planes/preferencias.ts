import { CINES } from "@/data/cines";
import { PERFIL_POR_DEFECTO, type Perfil } from "@/engine/tipos";

export interface Preferencias {
  /** Identificadores de todos los cines, de más a menos favorito. */
  cines: string[];
  perfil: Perfil;
}

export const PERFILES: Perfil[] = ["arriesgado", "relajado", "muy-relajado"];

export const PREFERENCIAS_POR_DEFECTO: Preferencias = {
  cines: CINES.map((cine) => cine.id),
  perfil: PERFIL_POR_DEFECTO,
};

/** Permite cambiar el formato en el futuro sin interpretar mal lo guardado. */
const VERSION = 1;

/** Interpreta lo guardado en el navegador. Lo que falte o esté dañado toma su valor por defecto. */
export function leerPreferencias(texto: string | null): Preferencias {
  let datos: unknown;
  try {
    datos = JSON.parse(texto ?? "null");
  } catch {
    return PREFERENCIAS_POR_DEFECTO;
  }
  if (!esObjeto(datos) || datos.version !== VERSION) return PREFERENCIAS_POR_DEFECTO;

  const guardados: unknown[] = Array.isArray(datos.cines) ? datos.cines : [];
  const { cines } = PREFERENCIAS_POR_DEFECTO;
  // Se conserva el orden de los cines conocidos; uno nuevo en la aplicación va al final.
  const conocidos = [...new Set(guardados)].filter((id): id is string => cines.some((cine) => cine === id));
  return {
    cines: [...conocidos, ...cines.filter((id) => !conocidos.includes(id))],
    perfil: esPerfil(datos.perfil) ? datos.perfil : PERFIL_POR_DEFECTO,
  };
}

export function escribirPreferencias({ cines, perfil }: Preferencias): string {
  return JSON.stringify({ version: VERSION, cines, perfil });
}

/** Comprueba unas preferencias llegadas del navegador: todos los cines, una vez cada uno, y un perfil conocido. */
export function validarPreferencias(valor: unknown): Preferencias | null {
  if (!esObjeto(valor) || !Array.isArray(valor.cines) || !esPerfil(valor.perfil)) return null;
  const cines: unknown[] = valor.cines;
  const { cines: todos } = PREFERENCIAS_POR_DEFECTO;
  if (cines.length !== todos.length || !todos.every((id) => cines.includes(id))) return null;
  return { cines: cines as string[], perfil: valor.perfil };
}

/**
 * Sube (-1) o baja (1) un cine un puesto entre los que se ven; los ocultos conservan su lugar en
 * la lista. En los extremos no cambia nada.
 */
export function moverCine(cines: string[], id: string, paso: -1 | 1, visibles: string[] = cines): string[] {
  const vistos = cines.filter((cine) => visibles.includes(cine));
  const desde = vistos.indexOf(id);
  const vecino = vistos[desde + paso];
  if (desde === -1 || vecino === undefined) return cines;
  const nuevos = cines.filter((otro) => otro !== id);
  nuevos.splice(cines.indexOf(vecino), 0, id);
  return nuevos;
}

function esPerfil(valor: unknown): valor is Perfil {
  return PERFILES.some((perfil) => perfil === valor);
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}
