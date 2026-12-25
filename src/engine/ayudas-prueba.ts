// Ayudas compartidas por las pruebas del motor.
import type { Hueco, Pase } from "./tipos";

/** "18:00" → minutos. Las horas a partir de 24 son del día siguiente: "24:30" son las 00:30. */
export function hora(texto: string): number {
  const [h, m] = texto.split(":").map(Number);
  return h! * 60 + m!;
}

export function pase(inicio: string, cineId = "manoteras", duracion = 120): Pase {
  return { id: `${cineId}-${inicio}`, peliculaId: `P-${inicio}`, cineId, inicio: hora(inicio), duracion };
}

export function hueco(inicio: string, fin: string): Hueco {
  return { inicio: hora(inicio), fin: hora(fin) };
}
