export interface Cine {
  id: string;
  nombre: string;
}

/** Cines de la primera versión. El `id` es el que usa el fichero de horarios. */
export const CINES: Cine[] = [
  { id: "manoteras", nombre: "Cinesa Manoteras" },
  { id: "mendez-alvaro", nombre: "Cinesa Méndez Álvaro" },
  { id: "nassica", nombre: "Cinesa Nassica" },
  { id: "parquesur", nombre: "Cinesa Parquesur" },
];
