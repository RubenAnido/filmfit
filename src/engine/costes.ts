import type { Criterio } from "./tipos";

/** Medidas de una combinación de pases. En todas, menos es mejor. */
export interface Medidas {
  dias: number;
  /** Minutos entre el fin de una película y el siguiente pase del mismo día. */
  tiempoMuerto: number;
  /** Suma de las posiciones de los cines en la lista de preferencia. */
  cines: number;
  /** Fin de la última película. Al ser minutos seguidos, incluye el día. */
  fin: number;
  /** Suma de horas de inicio; solo sirve para desempatar siempre igual. */
  inicios: number;
}

export const CRITERIOS: Criterio[] = ["mas-compacto", "acaba-antes", "cines-favoritos"];

/** Medidas de cada criterio, de más a menos importante. */
const ORDEN: Record<Criterio, (keyof Medidas)[]> = {
  "mas-compacto": ["dias", "tiempoMuerto", "cines", "fin", "inicios"],
  "acaba-antes": ["fin", "cines", "dias", "tiempoMuerto", "inicios"],
  "cines-favoritos": ["cines", "dias", "tiempoMuerto", "fin", "inicios"],
};

export function compararMedidas(a: Medidas, b: Medidas, criterio: Criterio): number {
  for (const medida of ORDEN[criterio]) {
    if (a[medida] !== b[medida]) return a[medida] - b[medida];
  }
  return 0;
}

/**
 * Coste de una combinación para un criterio: el valor de sus películas, en negativo, y después sus
 * medidas en el orden del criterio. Menos es mejor.
 *
 * Al buscar se comparan y suman millones de costes. Para que sea rápido no son listas: cada parte
 * ocupa unas cifras fijas de un número, como las horas y los minutos en 1830. No caben en uno solo,
 * así que `a` lleva lo más importante y `b` el resto. Se suman por separado.
 */
export interface Coste {
  a: number;
  b: number;
}

/** Cuánto suma cada unidad de una medida a cada parte del coste. */
export interface Pesos {
  a: Medidas;
  b: Medidas;
  /** Lo que resta de `a` cada punto de valor. */
  valor: number;
}

/** Medidas que van en la primera parte del coste, junto al valor. */
const EN_LA_PRIMERA = 3;

/**
 * Reparte las cifras de cada criterio.
 *
 * @param maximos lo más que puede sumar cada medida en un plan entero: con menos sitio, una medida
 * invadiría las cifras de la anterior
 * @param valorMaximo lo mismo, para el valor
 */
export function calcularPesos(criterio: Criterio, maximos: Medidas, valorMaximo: number): Pesos {
  const repartir = (medidas: (keyof Medidas)[]) => {
    const pesos: Medidas = { dias: 0, tiempoMuerto: 0, cines: 0, fin: 0, inicios: 0 };
    let peso = 1;
    for (const medida of medidas.toReversed()) {
      pesos[medida] = peso;
      peso *= maximos[medida] + 1;
    }
    return { pesos, siguiente: peso };
  };
  const primera = repartir(ORDEN[criterio].slice(0, EN_LA_PRIMERA));
  const segunda = repartir(ORDEN[criterio].slice(EN_LA_PRIMERA));
  if (primera.siguiente * (valorMaximo + 1) > Number.MAX_SAFE_INTEGER || segunda.siguiente > Number.MAX_SAFE_INTEGER) {
    throw new RangeError("Los pases abarcan demasiado tiempo para planificarlos juntos.");
  }
  return { a: primera.pesos, b: segunda.pesos, valor: primera.siguiente };
}
