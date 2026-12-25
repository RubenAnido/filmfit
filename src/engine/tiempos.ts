import type { Minutos, Pase, Perfil } from "./tipos";

const ANUNCIOS = 20;
const CREDITOS = 7;
const DESCANSO = 5;
const CAMBIO_DE_CINE = 120;

/** Minutos que cada perfil suma a la hora en que quedas libre. */
const AJUSTE_POR_PERFIL: Record<Perfil, number> = {
  arriesgado: -5,
  relajado: 0,
  "muy-relajado": 20,
};

/** Hora a la que sales de la película: con anuncios y sin los créditos. */
export function finDePelicula(pase: Pase): Minutos {
  return pase.inicio + ANUNCIOS + pase.duracion - CREDITOS;
}

/** Hora a la que quedas libre, tras el descanso. */
export function horaLibre(pase: Pase): Minutos {
  return finDePelicula(pase) + DESCANSO;
}

/** Primera hora anunciada válida para otro pase, en el cine indicado, después de `anterior`. */
export function inicioMinimoSiguiente(
  anterior: Pase,
  cineSiguienteId: string,
  perfil: Perfil,
): Minutos {
  if (cineSiguienteId !== anterior.cineId) {
    // El cambio de cine no depende del perfil.
    return finDePelicula(anterior) + CAMBIO_DE_CINE;
  }
  return horaLibre(anterior) + AJUSTE_POR_PERFIL[perfil];
}

/** Indica si da tiempo a ver `siguiente` después de `anterior`. */
export function sePuedeEncadenar(anterior: Pase, siguiente: Pase, perfil: Perfil): boolean {
  return siguiente.inicio >= inicioMinimoSiguiente(anterior, siguiente.cineId, perfil);
}
