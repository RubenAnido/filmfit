/**
 * Minutos en hora local de Madrid desde un origen común a todas las fechas.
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
