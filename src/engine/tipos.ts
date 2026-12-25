/**
 * Minutos en hora local de Madrid desde las 00:00 de un día de origen, común a todas las fechas.
 * Al ser un número continuo, las 00:30 van después de las 23:59 sin casos especiales.
 */
export type Minutos = number;

/** Margen que acepta el usuario entre dos películas en el mismo cine. */
export type Perfil = "arriesgado" | "relajado" | "muy-relajado";

export const PERFIL_POR_DEFECTO: Perfil = "relajado";

/** Una proyección concreta de una película en un cine. */
export interface Pase {
  id: string;
  peliculaId: string;
  cineId: string;
  /** Hora anunciada, antes de los anuncios. */
  inicio: Minutos;
  /** Duración de la película en minutos, sin anuncios. */
  duracion: number;
}

/** Tiempo libre del usuario. Puede terminar pasada la medianoche. */
export interface Hueco {
  inicio: Minutos;
  fin: Minutos;
}

export type NombrePausa = "comida" | "cena";

/** Franja en la que hay que reservar tiempo seguido para comer o cenar. */
export interface Pausa {
  nombre: NombrePausa;
  /** Inicio y fin de la franja, en minutos desde las 00:00 del día. */
  desde: number;
  hasta: number;
  /** Minutos seguidos que deben quedar libres dentro de la franja. */
  minimo: number;
}

export interface Reglas {
  perfil: Perfil;
  maximoPorDia: number;
  /** Pausas activas; para desactivar una, se quita de la lista. */
  pausas: Pausa[];
}

export const REGLAS_POR_DEFECTO: Reglas = {
  perfil: PERFIL_POR_DEFECTO,
  maximoPorDia: 3,
  pausas: [
    { nombre: "comida", desde: 13 * 60 + 30, hasta: 16 * 60, minimo: 45 },
    { nombre: "cena", desde: 20 * 60 + 30, hasta: 23 * 60, minimo: 45 },
  ],
};

export type Marca = "imprescindible" | "me-apetece";

/** Qué optimiza cada alternativa, a igualdad de películas marcadas. */
export type Criterio = "mas-compacto" | "acaba-antes" | "cines-favoritos";
