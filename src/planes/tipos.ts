import type { Version } from "@/data/horarios";
import type { Criterio, Marca } from "@/engine/tipos";

/** Límites con los que el motor responde en pocos segundos y con resultado exacto (ver T5). */
export const MAXIMO_MARCADAS = 15;
export const MAXIMO_HUECOS = 6;
export const MAXIMO_DIAS = 3;

export interface HuecoSolicitado {
  /** AAAA-MM-DD */
  fecha: string;
  /** HH:MM */
  inicio: string;
  /** HH:MM; si es anterior al inicio, es del día siguiente. */
  fin: string;
}

export interface Solicitud {
  marcas: Record<string, Marca>;
  huecos: HuecoSolicitado[];
}

/** Plan listo para mostrar. */
export interface PlanVista {
  criterios: Criterio[];
  dias: { fecha: string; pases: PaseVista[] }[];
  imprescindiblesFuera: { titulo: string; motivo: string }[];
}

export interface PaseVista {
  id: string;
  titulo: string;
  cine: string;
  version: Version;
  inicio: string;
  fin: string;
  /** Empieza pasada la medianoche del día en que se muestra. */
  deMadrugada: boolean;
}

export type Respuesta = { ok: true; planes: PlanVista[] } | { ok: false; mensaje: string };
