import type { Marca } from "@/engine/tipos";

/** Pase que el usuario fija o quita, con lo necesario para mostrarlo. */
export interface PaseAjustado {
  id: string;
  peliculaId: string;
  titulo: string;
  cine: string;
  /** AAAA-MM-DD */
  fecha: string;
  /** HH:MM */
  hora: string;
}

export interface Ajuste {
  tipo: "fijado" | "quitado";
  pase: PaseAjustado;
}

/** Fija un pase. Sustituye al que hubiera fijado de la misma película: así se cambia de pase. */
export function fijar(ajustes: Ajuste[], pase: PaseAjustado): Ajuste[] {
  const resto = deshacer(ajustes, pase.id).filter(
    (ajuste) => ajuste.tipo !== "fijado" || ajuste.pase.peliculaId !== pase.peliculaId,
  );
  return [...resto, { tipo: "fijado", pase }];
}

/** Quita un pase; si estaba fijado, deja de estarlo. */
export function quitar(ajustes: Ajuste[], pase: PaseAjustado): Ajuste[] {
  return [...deshacer(ajustes, pase.id), { tipo: "quitado", pase }];
}

export function deshacer(ajustes: Ajuste[], paseId: string): Ajuste[] {
  return ajustes.filter((ajuste) => ajuste.pase.id !== paseId);
}

/** Descarta los ajustes de películas que ya no están marcadas. */
export function deMarcadas(ajustes: Ajuste[], marcas: Record<string, Marca>): Ajuste[] {
  return ajustes.filter((ajuste) => Object.hasOwn(marcas, ajuste.pase.peliculaId));
}

export function idsDe(ajustes: Ajuste[], tipo: Ajuste["tipo"]): string[] {
  return ajustes.filter((ajuste) => ajuste.tipo === tipo).map((ajuste) => ajuste.pase.id);
}
