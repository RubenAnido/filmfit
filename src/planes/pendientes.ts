import type { Cartelera } from "@/data/horarios";
import { MINUTOS_POR_DIA } from "@/engine/huecos";
import type { Minutos } from "@/engine/tipos";

/** Un pase se ofrece hasta su hora anunciada. */
export function estaPendiente(pase: { inicio: Minutos }, ahora: Minutos): boolean {
  return pase.inicio > ahora;
}

/** La cartelera sin los pases que ya han empezado ni las películas a las que no les queda ninguno. */
export function soloPendientes({ peliculas, pases }: Cartelera, ahora: Minutos): Cartelera {
  const quedan = pases.filter((pase) => estaPendiente(pase, ahora));
  const conPases = new Set(quedan.map(({ peliculaId }) => peliculaId));
  return { peliculas: peliculas.filter(({ id }) => conPases.has(id)), pases: quedan };
}

/**
 * Mueve los horarios de la demo un número entero de semanas, para que siempre sean los del
 * próximo fin de semana completo. Los identificadores no cambian.
 */
export function moverAlProximoFinDeSemana(demo: Cartelera, ahora: Minutos): Cartelera {
  const semana = 7 * MINUTOS_POR_DIA;
  const primero = Math.min(...demo.pases.map(({ inicio }) => inicio));
  const desfase = (Math.floor((ahora - primero) / semana) + 1) * semana;
  return { ...demo, pases: demo.pases.map((pase) => ({ ...pase, inicio: pase.inicio + desfase })) };
}
