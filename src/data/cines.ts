export interface Cine {
  id: string;
  nombre: string;
}

/** Cines de la primera versión, todos de Cinesa. El `id` es el que usa el fichero de horarios. */
export const CINES: Cine[] = [
  { id: "manoteras", nombre: "Manoteras" },
  { id: "mendez-alvaro", nombre: "Méndez Álvaro" },
  { id: "nassica", nombre: "Nassica" },
  { id: "parquesur", nombre: "Parquesur" },
];
