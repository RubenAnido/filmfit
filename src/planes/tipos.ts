import type { Version } from "@/data/horarios";
import type { Criterio, Marca } from "@/engine/tipos";
import type { Filtros } from "./filtros";
import type { Preferencias } from "./preferencias";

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
  /** Identificadores de pases que deben estar en todos los planes. */
  fijados?: string[];
  /** Identificadores de pases que no se deben proponer. */
  quitados?: string[];
  /** Si faltan, se usan las de por defecto. */
  preferencias?: Preferencias;
  /** Si faltan, se usan los de por defecto. */
  filtros?: Filtros;
}

/** Plan listo para mostrar. */
export interface PlanVista {
  criterios: Criterio[];
  dias: DiaVista[];
  imprescindiblesFuera: { titulo: string; motivo: string }[];
}

/** Tramo en minutos desde las 00:00 del día; pasada la medianoche, sigue a partir de 1440. */
export interface Tramo {
  desde: number;
  hasta: number;
}

export interface DiaVista {
  /** AAAA-MM-DD */
  fecha: string;
  /** Huecos del usuario ese día. */
  huecos: Tramo[];
  pases: PaseVista[];
}

export interface PaseVista {
  id: string;
  peliculaId: string;
  titulo: string;
  cine: string;
  version: Version;
  /** Fecha real, AAAA-MM-DD: de madrugada es la del día siguiente al del hueco. */
  fecha: string;
  inicio: string;
  fin: string;
  tramo: Tramo;
}

export type Respuesta = { ok: true; planes: PlanVista[] } | { ok: false; mensaje: string; sesionCaducada?: true };
