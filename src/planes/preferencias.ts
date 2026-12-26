import { CINES } from "@/data/cines";
import { PERFIL_POR_DEFECTO, REGLAS_POR_DEFECTO, type NombrePausa, type Perfil, type Reglas } from "@/engine/tipos";

export interface Preferencias {
  /** Identificadores de todos los cines, de más a menos favorito. */
  cines: string[];
  perfil: Perfil;
  /** Películas al día como máximo. */
  maximoPorDia: number;
  /** Minutos libres para cada pausa; 0 la desactiva. */
  pausas: Record<NombrePausa, number>;
}

/** Con más de 5 no se ganan planes razonables: son más de 13 horas de cine. */
export const MAXIMOS_POR_DIA = [1, 2, 3, 4, 5];
export const MINUTOS_DE_PAUSA = [0, 30, 45, 60, 90];

export const PERFILES: Perfil[] = ["arriesgado", "relajado", "muy-relajado"];

export const PREFERENCIAS_POR_DEFECTO: Preferencias = {
  cines: CINES.map((cine) => cine.id),
  perfil: PERFIL_POR_DEFECTO,
  maximoPorDia: REGLAS_POR_DEFECTO.maximoPorDia,
  pausas: { comida: minutosPorDefecto("comida"), cena: minutosPorDefecto("cena") },
};

function minutosPorDefecto(nombre: NombrePausa): number {
  return REGLAS_POR_DEFECTO.pausas.find((pausa) => pausa.nombre === nombre)?.minimo ?? 0;
}

/** Traduce las preferencias a las reglas del motor. Las franjas de comida y cena no se pueden cambiar. */
export function reglasDe({ perfil, maximoPorDia, pausas }: Preferencias): Reglas {
  return {
    perfil,
    maximoPorDia,
    pausas: REGLAS_POR_DEFECTO.pausas
      .map((pausa) => ({ ...pausa, minimo: pausas[pausa.nombre] }))
      .filter(({ minimo }) => minimo > 0),
  };
}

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
  const porDefecto = PREFERENCIAS_POR_DEFECTO;
  const pausas = esObjeto(datos.pausas) ? datos.pausas : {};
  // El máximo y las pausas se añadieron después: quien ya tenía preferencias empieza con las de siempre.
  return {
    cines: [...conocidos, ...cines.filter((id) => !conocidos.includes(id))],
    perfil: esPerfil(datos.perfil) ? datos.perfil : PERFIL_POR_DEFECTO,
    maximoPorDia: unoDe(MAXIMOS_POR_DIA, datos.maximoPorDia) ?? porDefecto.maximoPorDia,
    pausas: {
      comida: unoDe(MINUTOS_DE_PAUSA, pausas.comida) ?? porDefecto.pausas.comida,
      cena: unoDe(MINUTOS_DE_PAUSA, pausas.cena) ?? porDefecto.pausas.cena,
    },
  };
}

export function escribirPreferencias({ cines, perfil, maximoPorDia, pausas }: Preferencias): string {
  return JSON.stringify({ version: VERSION, cines, perfil, maximoPorDia, pausas });
}

/** Comprueba unas preferencias llegadas del navegador: todos los cines, una vez cada uno, y valores conocidos. */
export function validarPreferencias(valor: unknown): Preferencias | null {
  if (!esObjeto(valor) || !Array.isArray(valor.cines) || !esPerfil(valor.perfil)) return null;
  const cines: unknown[] = valor.cines;
  const { cines: todos } = PREFERENCIAS_POR_DEFECTO;
  if (cines.length !== todos.length || !todos.every((id) => cines.includes(id))) return null;
  const maximoPorDia = unoDe(MAXIMOS_POR_DIA, valor.maximoPorDia);
  const comida = esObjeto(valor.pausas) ? unoDe(MINUTOS_DE_PAUSA, valor.pausas.comida) : null;
  const cena = esObjeto(valor.pausas) ? unoDe(MINUTOS_DE_PAUSA, valor.pausas.cena) : null;
  if (maximoPorDia === null || comida === null || cena === null) return null;
  return { cines: cines as string[], perfil: valor.perfil, maximoPorDia, pausas: { comida, cena } };
}

/**
 * Sube (negativo) o baja un cine los puestos que se indican entre los que se ven; los ocultos
 * conservan su lugar en la lista. Más allá de los extremos no cambia nada.
 */
export function moverCine(cines: string[], id: string, puestos: number, visibles: string[] = cines): string[] {
  const vistos = cines.filter((cine) => visibles.includes(cine));
  const desde = vistos.indexOf(id);
  const vecino = vistos[desde + puestos];
  if (desde === -1 || vecino === undefined) return cines;
  const nuevos = cines.filter((otro) => otro !== id);
  nuevos.splice(cines.indexOf(vecino), 0, id);
  return nuevos;
}

function unoDe(validos: number[], valor: unknown): number | null {
  return validos.find((valido) => valido === valor) ?? null;
}

function esPerfil(valor: unknown): valor is Perfil {
  return PERFILES.some((perfil) => perfil === valor);
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}
