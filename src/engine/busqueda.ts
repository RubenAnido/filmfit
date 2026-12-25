import { respetaPausa } from "./dia";
import { finDePelicula, sePuedeEncadenar } from "./tiempos";
import type { Criterio, Hueco, Marca, Pase, Reglas } from "./tipos";

/** Huecos de un día y los pases marcados que caben en ellos. */
export interface DiaCandidato {
  huecos: Hueco[];
  pases: Pase[];
}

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

/** Una imprescindible pesa más que todas las "me apetece" juntas. */
const PESO_IMPRESCINDIBLE = 10_000;

/** Una película con un pase fijado pesa más que todas las demás juntas. */
const PESO_FIJADA = 10_000_000;

/**
 * Coste para un criterio: primero el valor de las películas en negativo y después las
 * medidas en el orden del criterio. Se compara posición a posición; menos es mejor.
 */
type Coste = readonly number[];

/** Pases elegidos y su coste. `peliculas` tiene un bit por película, para ver si dos comparten alguna. */
interface Opcion {
  peliculas: bigint;
  coste: Coste;
  pases: Pase[];
}

/** Plan a medio construir. Los pases se enlazan para no copiar listas en cada paso. */
interface Parcial {
  peliculas: bigint;
  coste: Coste;
  opcion: Opcion;
  previo: Parcial | null;
}

const COSTE_CERO: Coste = [0, 0, 0, 0, 0, 0];
const NADA: Opcion = { peliculas: 0n, coste: COSTE_CERO, pases: [] };

/** Planes parciales que se conservan por día en la primera pasada, rápida y aproximada. */
const PARCIALES_PRIMERA_PASADA = 200;

/**
 * Tope de la segunda pasada, para no agotar la memoria con muchos días y muchas marcadas.
 * Por debajo, el resultado es exacto; si se supera, es muy bueno pero sin garantía de óptimo.
 */
const MAXIMO_PARCIALES = 5_000;

export function compararMedidas(a: Medidas, b: Medidas, criterio: Criterio): number {
  for (const medida of ORDEN[criterio]) {
    if (a[medida] !== b[medida]) return a[medida] - b[medida];
  }
  return 0;
}

export function posicionDeCine(cineId: string, cinesPreferidos: string[]): number {
  const posicion = cinesPreferidos.indexOf(cineId);
  return posicion === -1 ? cinesPreferidos.length : posicion;
}

/**
 * Busca la mejor combinación para cada criterio entre las que incluyen más
 * imprescindibles y, después, más "me apetece". Devuelve null si no hay ninguna.
 *
 * Primero resuelve cada día por separado y se queda con lo mejor para cada grupo de
 * películas; después une los días. Así evita probar todos los fines de semana posibles.
 *
 * Las películas de `fijadas` pasan por delante de cualquier marca. Quien llama debe dejar solo
 * su pase fijado entre los candidatos y comprobar que se pueden ver juntas.
 */
export function buscarMejores(
  dias: DiaCandidato[],
  marcas: ReadonlyMap<string, Marca>,
  cinesPreferidos: string[],
  reglas: Reglas,
  fijadas: ReadonlySet<string> = new Set(),
): Record<Criterio, Pase[]> | null {
  // Del último día al primero: así el fin del plan queda decidido desde el principio
  // y descartar planes parciales nunca elimina el mejor.
  const porDia = [...dias]
    .sort((a, b) => b.huecos[0]!.inicio - a.huecos[0]!.inicio)
    .map((dia) => resolverDia(dia, marcas, cinesPreferidos, reglas, fijadas));
  if (porDia.every((dia) => dia["mas-compacto"].final.length === 1)) return null;

  const mejor = (criterio: Criterio) => unirDias(porDia.map((dia) => dia[criterio]));
  return {
    "mas-compacto": mejor("mas-compacto"),
    "acaba-antes": mejor("acaba-antes"),
    "cines-favoritos": mejor("cines-favoritos"),
  };
}

/** Opciones de un día para un criterio, de mejor a peor. La última es no ir al cine. */
interface DiaResuelto {
  /** Si es el último día del plan. */
  final: Opcion[];
  /** Si hay cine otro día después: su hora de fin no cuenta. */
  intermedio: Opcion[];
}

function resolverDia(
  dia: DiaCandidato,
  marcas: ReadonlyMap<string, Marca>,
  cinesPreferidos: string[],
  reglas: Reglas,
  fijadas: ReadonlySet<string>,
): Record<Criterio, DiaResuelto> {
  const valorDe = (peliculaId: string) => {
    if (fijadas.has(peliculaId)) return PESO_FIJADA;
    return marcas.get(peliculaId) === "imprescindible" ? PESO_IMPRESCINDIBLE : 1;
  };
  const posicion = (pase: Pase) => posicionDeCine(pase.cineId, cinesPreferidos);
  const pases = [...dia.pases].sort(
    (a, b) => a.inicio - b.inicio || posicion(a) - posicion(b) || (a.id < b.id ? -1 : 1),
  );
  const bits = new Map([...marcas.keys()].sort().map((id, i) => [id, 1n << BigInt(i)]));
  const nuevoGrupo = () => ({ final: new Map<bigint, Opcion>(), intermedio: new Map<bigint, Opcion>() });
  const grupos = {
    "mas-compacto": nuevoGrupo(),
    "acaba-antes": nuevoGrupo(),
    "cines-favoritos": nuevoGrupo(),
  };

  const ampliar = (desde: number, actuales: Pase[], peliculas: bigint, valor: number, medidas: Medidas) => {
    const anterior = actuales.at(-1);
    for (let i = desde; i < pases.length; i++) {
      const pase = pases[i]!;
      const bit = bits.get(pase.peliculaId)!;
      if ((peliculas & bit) !== 0n) continue;
      if (anterior && !sePuedeEncadenar(anterior, pase, reglas.perfil)) continue;

      const elegidos = [...actuales, pase];
      const nuevas = peliculas | bit;
      const nuevoValor = valor + valorDe(pase.peliculaId);
      const nuevasMedidas: Medidas = {
        dias: 1,
        tiempoMuerto: medidas.tiempoMuerto + (anterior ? pase.inicio - finDePelicula(anterior) : 0),
        cines: medidas.cines + posicion(pase),
        fin: finDePelicula(pase),
        inicios: medidas.inicios + pase.inicio,
      };

      if (reglas.pausas.every((pausa) => respetaPausa(elegidos, dia.huecos, pausa))) {
        for (const criterio of CRITERIOS) {
          const { final, intermedio } = grupos[criterio];
          guardarSiMejora(final, elegidos, nuevas, costeDe(nuevoValor, nuevasMedidas, criterio));
          const sinFin = { ...nuevasMedidas, fin: 0 };
          guardarSiMejora(intermedio, elegidos, nuevas, costeDe(nuevoValor, sinFin, criterio));
        }
      }
      // Aunque falte la pausa, otra película después podría hacer válido el día.
      if (elegidos.length < reglas.maximoPorDia) ampliar(i + 1, elegidos, nuevas, nuevoValor, nuevasMedidas);
    }
  };
  if (reglas.maximoPorDia >= 1) {
    ampliar(0, [], 0n, 0, { dias: 0, tiempoMuerto: 0, cines: 0, fin: 0, inicios: 0 });
  }

  const ordenar = (opciones: Map<bigint, Opcion>) =>
    [...opciones.values(), NADA].sort((a, b) => compararCostes(a.coste, b.coste));
  const resolver = (criterio: Criterio): DiaResuelto => ({
    final: ordenar(grupos[criterio].final),
    intermedio: ordenar(grupos[criterio].intermedio),
  });
  return {
    "mas-compacto": resolver("mas-compacto"),
    "acaba-antes": resolver("acaba-antes"),
    "cines-favoritos": resolver("cines-favoritos"),
  };
}

function guardarSiMejora(opciones: Map<bigint, Opcion>, pases: Pase[], peliculas: bigint, coste: Coste): void {
  const existente = opciones.get(peliculas);
  if (!existente || compararCostes(coste, existente.coste) < 0) {
    opciones.set(peliculas, { peliculas, coste, pases });
  }
}

/** Elige una opción por día, sin repetir películas, con el menor coste total. */
function unirDias(dias: DiaResuelto[]): Pase[] {
  // Coste mínimo que añadirían los días restantes si no hubiera películas repetidas.
  // Ningún plan puede mejorarlo, así que permite descartar los que ya no alcanzan al mejor.
  const restoConCine: Coste[] = [COSTE_CERO]; // ya hay cine un día posterior
  const restoSinCine: Coste[] = [COSTE_CERO]; // todavía no
  for (const dia of [...dias].reverse()) {
    const conCine = sumar(dia.intermedio[0]!.coste, restoConCine[0]!);
    const siEsFinal = sumar(dia.final[0]!.coste, restoConCine[0]!);
    const sinCine = compararCostes(siEsFinal, restoSinCine[0]!) < 0 ? siEsFinal : restoSinCine[0]!;
    restoConCine.unshift(conCine);
    restoSinCine.unshift(sinCine);
  }

  // Películas que aún se pueden ver a partir de cada día y cuánto vale cada una.
  const valorPorPelicula = new Map<bigint, number>();
  const disponibles: bigint[] = [0n];
  for (const dia of [...dias].reverse()) {
    let peliculas = disponibles[0]!;
    for (const opcion of dia.final) {
      peliculas |= opcion.peliculas;
      if (opcion.pases.length === 1) valorPorPelicula.set(opcion.peliculas, -opcion.coste[0]!);
    }
    disponibles.unshift(peliculas);
  }
  const valorSinVer = (vistas: bigint, dia: number) => {
    let total = 0;
    for (const [pelicula, valor] of valorPorPelicula) {
      if ((disponibles[dia]! & ~vistas & pelicula) !== 0n) total += valor;
    }
    return total;
  };

  const buscar = (mejorConocido: Parcial | null, maximoParciales: number): Parcial | null => {
    let parciales: Parcial[] = [{ peliculas: 0n, coste: COSTE_CERO, opcion: NADA, previo: null }];
    dias.forEach((dia, i) => {
      const siguientes = new Map<bigint, Parcial>();
      for (const previo of parciales) {
        const sinCineAun = previo.peliculas === 0n;
        const opciones = sinCineAun ? dia.final : dia.intermedio;
        const tope = valorSinVer(previo.peliculas, i);
        for (let j = 0; j < opciones.length; j++) {
          const opcion = opciones[j]!;
          const resto = (sinCineAun && opcion === NADA ? restoSinCine : restoConCine)[i + 1]!;
          // Los días restantes no pueden aportar más que las películas que quedan por ver.
          const topado = -(opcion.coste[0]! + resto[0]!) > tope;
          const restoPosible = topado ? [-tope - opcion.coste[0]!, 0, 0, 0, 0, 0] : resto;
          if (mejorConocido && !puedeMejorar(previo.coste, opcion.coste, restoPosible, mejorConocido.coste)) {
            // Van de mejor a peor: si no hay tope, las siguientes tampoco lo mejorarían. Se salta
            // a "no ir al cine", que es la última y puede tener otro resto.
            if (!topado) j = Math.max(j, opciones.length - 2);
            continue;
          }
          if ((previo.peliculas & opcion.peliculas) !== 0n) continue;
          const peliculas = previo.peliculas | opcion.peliculas;
          const existente = siguientes.get(peliculas);
          if (existente && compararSuma(previo.coste, opcion.coste, existente.coste) >= 0) continue;
          siguientes.set(peliculas, { peliculas, coste: sumar(previo.coste, opcion.coste), opcion, previo });
        }
      }
      parciales = [...siguientes.values()].sort((a, b) => compararCostes(a.coste, b.coste));
      if (parciales.length > maximoParciales) parciales.length = maximoParciales;
    });
    return parciales[0] ?? mejorConocido;
  };

  // La primera pasada da una buena solución; la segunda, exacta, solo sigue lo que la supere.
  const aproximado = buscar(null, PARCIALES_PRIMERA_PASADA);
  const pases: Pase[] = [];
  for (let p = buscar(aproximado, MAXIMO_PARCIALES); p; p = p.previo) pases.push(...p.opcion.pases);
  return pases.sort((a, b) => a.inicio - b.inicio);
}

function costeDe(valor: number, medidas: Medidas, criterio: Criterio): Coste {
  return [-valor, ...ORDEN[criterio].map((medida) => medidas[medida])];
}

function sumar(a: Coste, b: Coste): Coste {
  return a.map((x, i) => x + b[i]!);
}

function compararCostes(a: Coste, b: Coste): number {
  return compararSuma(a, COSTE_CERO, b);
}

/** Compara a + b con c sin crear listas intermedias. */
function compararSuma(a: Coste, b: Coste, c: Coste): number {
  for (let i = 0; i < c.length; i++) {
    const diferencia = a[i]! + b[i]! - c[i]!;
    if (diferencia !== 0) return diferencia;
  }
  return 0;
}

function puedeMejorar(previo: Coste, opcion: Coste, resto: Coste, mejor: Coste): boolean {
  for (let i = 0; i < mejor.length; i++) {
    const diferencia = previo[i]! + opcion[i]! + resto[i]! - mejor[i]!;
    if (diferencia !== 0) return diferencia < 0;
  }
  return false;
}
