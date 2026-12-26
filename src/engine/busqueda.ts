import { calcularPesos, CRITERIOS, type Coste, type Medidas, type Pesos } from "./costes";
import { dejaPausa, faltaPausa, pausasExigibles } from "./dia";
import { finDePelicula, sePuedeEncadenar } from "./tiempos";
import type { Criterio, Hueco, Marca, Pase, Reglas } from "./tipos";

/** Huecos de un día y los pases marcados que caben en ellos. */
export interface DiaCandidato {
  huecos: Hueco[];
  pases: Pase[];
}

/** Pases elegidos en un día y sus medidas. Se enlazan del último al primero para no copiar listas en cada paso. */
interface Combinacion {
  ultimo: Candidato;
  anterior: Combinacion | null;
  primero: Candidato;
  cuantos: number;
  /** Un bit por película. */
  peliculas: number;
  valor: number;
  tiempoMuerto: number;
  cines: number;
  inicios: number;
  /** Un bit por cada pausa que cabe entre sus pases. */
  pausas: number;
}

interface Opcion extends Coste {
  combinacion: Combinacion;
}

/** Lo mejor de un día viendo unas películas concretas, para cada criterio y en el orden de CRITERIOS. */
interface Grupo {
  /** Un bit por película, para ver si dos grupos comparten alguna. Por eso hay un máximo de películas. */
  peliculas: number;
  /** Si es el último día del plan. */
  finales: Opcion[];
  /** Si hay cine otro día después: su hora de fin no cuenta. */
  intermedias: Opcion[];
}

/**
 * Se guarda lo mejor para cada grupo de películas posible, y cada película más los duplica: con 15 son
 * 32.768; con 20, un millón.
 */
const MAXIMO_PELICULAS = 20;

export function posicionDeCine(cineId: string, cinesPreferidos: string[]): number {
  const posicion = cinesPreferidos.indexOf(cineId);
  return posicion === -1 ? cinesPreferidos.length : posicion;
}

/** Lo que comparten todos los pasos de una búsqueda. */
interface Contexto {
  cinesPreferidos: string[];
  reglas: Reglas;
  /** Posición de cada película: la de su bit y la de su valor. */
  indices: ReadonlyMap<string, number>;
  /** Lo que vale cada película. */
  valores: number[];
  /** Pesos de cada criterio, en el orden de CRITERIOS. */
  pesos: Pesos[];
  /** Las horas se cuentan desde el primer pase, para que sean números pequeños. */
  origen: number;
}

/**
 * Busca la mejor combinación para cada criterio entre las que incluyen más
 * imprescindibles y, después, más "me apetece". Devuelve null si no hay ninguna.
 *
 * Primero resuelve cada día por separado y se queda con lo mejor para cada grupo de
 * películas; después une los días. Así evita probar todos los fines de semana posibles
 * y, aun así, el resultado es exacto.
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
  const contexto = prepararContexto(dias, marcas, cinesPreferidos, reglas, fijadas);
  // Del último día al primero: así el fin del plan queda decidido desde el principio
  // y descartar planes a medias nunca elimina el mejor.
  const porDia = dias
    .toSorted((a, b) => b.huecos[0]!.inicio - a.huecos[0]!.inicio)
    .map((dia) => resolverDia(dia, contexto));
  if (porDia.every((grupos) => grupos.length === 0)) return null;

  const [compacto, antes, favoritos] = CRITERIOS.map((_, criterio) => unirDias(porDia, criterio, contexto.valores.length));
  return { "mas-compacto": compacto!, "acaba-antes": antes!, "cines-favoritos": favoritos! };
}

function prepararContexto(
  dias: DiaCandidato[],
  marcas: ReadonlyMap<string, Marca>,
  cinesPreferidos: string[],
  reglas: Reglas,
  fijadas: ReadonlySet<string>,
): Contexto {
  const pases = dias.flatMap((dia) => dia.pases);
  const ids = [...new Set(pases.map(({ peliculaId }) => peliculaId))].sort();
  if (ids.length > MAXIMO_PELICULAS) throw new RangeError(`Se admiten ${MAXIMO_PELICULAS} películas como máximo.`);
  // Una imprescindible vale más que todas las "me apetece" juntas, y una con un pase fijado, más que
  // todas las demás.
  const base = ids.length + 1;
  const valores = ids.map((id) => {
    if (fijadas.has(id)) return base * base;
    return marcas.get(id) === "imprescindible" ? base : 1;
  });

  const origen = pases.reduce((primero, { inicio }) => Math.min(primero, inicio), Infinity);
  const fin = pases.reduce((ultimo, pase) => Math.max(ultimo, finDePelicula(pase) - origen), 0);
  const maximoDePases = dias.reduce((total, dia) => total + Math.min(reglas.maximoPorDia, dia.pases.length), 0);
  const maximos: Medidas = {
    dias: dias.length,
    tiempoMuerto: dias.length * fin,
    cines: maximoDePases * cinesPreferidos.length,
    fin,
    inicios: maximoDePases * fin,
  };
  const valorMaximo = valores.reduce((total, valor) => total + valor, 0);
  return {
    cinesPreferidos,
    reglas,
    indices: new Map(ids.map((id, i) => [id, i])),
    valores,
    pesos: CRITERIOS.map((criterio) => calcularPesos(criterio, maximos, valorMaximo)),
    origen,
  };
}

/** Un pase del día con lo que se consulta de él una y otra vez. */
interface Candidato {
  pase: Pase;
  bit: number;
  valor: number;
  posicion: number;
  /** Desde el origen. */
  inicio: number;
  fin: number;
  /** Los que se pueden ver después, por orden. */
  siguientes: Siguiente[];
}

interface Siguiente {
  candidato: Candidato;
  espera: number;
  /** Un bit por cada pausa que cabe en la espera. */
  pausas: number;
}

/** Lo mejor de un día para cada grupo de películas que se pueden ver juntas en él. */
function resolverDia(dia: DiaCandidato, { cinesPreferidos, reglas, indices, valores, pesos, origen }: Contexto): Grupo[] {
  const exigibles = pausasExigibles(dia.huecos, reglas.pausas);
  const candidatos = dia.pases
    .map((pase): Candidato => {
      const indice = indices.get(pase.peliculaId)!;
      return {
        pase,
        bit: 1 << indice,
        valor: valores[indice]!,
        posicion: posicionDeCine(pase.cineId, cinesPreferidos),
        inicio: pase.inicio - origen,
        fin: finDePelicula(pase) - origen,
        siguientes: [],
      };
    })
    .sort((a, b) => a.inicio - b.inicio || a.posicion - b.posicion || (a.pase.id < b.pase.id ? -1 : 1));
  candidatos.forEach((anterior, i) => {
    for (const candidato of candidatos.slice(i + 1)) {
      if (!sePuedeEncadenar(anterior.pase, candidato.pase, reglas.perfil)) continue;
      const pausas = exigibles.reduce(
        (caben, pausa, p) => (dejaPausa(anterior.pase, candidato.pase, pausa) ? caben | (1 << p) : caben),
        0,
      );
      anterior.siguientes.push({ candidato, espera: candidato.inicio - anterior.fin, pausas });
    }
  });

  const grupos = new Map<number, Grupo>();
  const guardar = (combinacion: Combinacion) => {
    const { peliculas, valor, tiempoMuerto, cines, inicios, ultimo } = combinacion;
    let grupo = grupos.get(peliculas);
    if (!grupo) {
      grupo = { peliculas, finales: [], intermedias: [] };
      grupos.set(peliculas, grupo);
    }
    for (let c = 0; c < pesos.length; c++) {
      const peso = pesos[c]!;
      const a =
        peso.a.dias + tiempoMuerto * peso.a.tiempoMuerto + cines * peso.a.cines + inicios * peso.a.inicios - valor * peso.valor;
      const b = peso.b.dias + tiempoMuerto * peso.b.tiempoMuerto + cines * peso.b.cines + inicios * peso.b.inicios;
      guardarSiMejora(grupo.finales, c, a + ultimo.fin * peso.a.fin, b + ultimo.fin * peso.b.fin, combinacion);
      guardarSiMejora(grupo.intermedias, c, a, b, combinacion);
    }
  };

  const ampliar = (anterior: Combinacion) => {
    if (anterior.cuantos >= reglas.maximoPorDia) return;
    for (const { candidato, espera, pausas } of anterior.ultimo.siguientes) {
      if ((anterior.peliculas & candidato.bit) !== 0) continue;
      const nueva: Combinacion = {
        ultimo: candidato,
        anterior,
        primero: anterior.primero,
        cuantos: anterior.cuantos + 1,
        peliculas: anterior.peliculas | candidato.bit,
        valor: anterior.valor + candidato.valor,
        tiempoMuerto: anterior.tiempoMuerto + espera,
        cines: anterior.cines + candidato.posicion,
        inicios: anterior.inicios + candidato.inicio,
        pausas: anterior.pausas | pausas,
      };
      if (!faltaPausa(nueva.primero.pase, candidato.pase, exigibles, nueva.pausas)) guardar(nueva);
      // Aunque falte la pausa, otra película después podría hacer válido el día.
      ampliar(nueva);
    }
  };
  for (const candidato of reglas.maximoPorDia >= 1 ? candidatos : []) {
    const sola: Combinacion = {
      ultimo: candidato,
      anterior: null,
      primero: candidato,
      cuantos: 1,
      peliculas: candidato.bit,
      valor: candidato.valor,
      tiempoMuerto: 0,
      cines: candidato.posicion,
      inicios: candidato.inicio,
      pausas: 0,
    };
    guardar(sola);
    ampliar(sola);
  }

  return [...grupos.values()];
}

/** Se llama millones de veces: solo crea la opción la primera vez. */
function guardarSiMejora(opciones: Opcion[], criterio: number, a: number, b: number, combinacion: Combinacion): void {
  const actual = opciones[criterio];
  if (!actual) {
    opciones[criterio] = { a, b, combinacion };
  } else if (a < actual.a || (a === actual.a && b < actual.b)) {
    actual.a = a;
    actual.b = b;
    actual.combinacion = combinacion;
  }
}

/**
 * Elige un grupo de películas por día, sin repetir ninguna, con el menor coste total.
 *
 * Avanza día a día y anota el plan de menor coste para cada conjunto de películas vistas. Basta con
 * uno: lo que se pueda añadir después solo depende de cuáles quedan por ver.
 */
function unirDias(dias: Grupo[][], criterio: number, cuantasPeliculas: number): Pase[] {
  const conjuntos = 1 << cuantasPeliculas;
  // Aún no se ha llegado a ninguno, salvo a no haber visto nada. Ver `Coste` para las dos partes.
  let costesA = new Float64Array(conjuntos).fill(Infinity);
  let costesB = new Float64Array(conjuntos).fill(Infinity);
  costesA[0] = costesB[0] = 0;

  /** Por cada día, con qué grupo se llega a cada conjunto: su posición más uno, o 0 si es no ir al cine. */
  const elegidos = dias.map((grupos, dia) => {
    const elegido = new Uint32Array(conjuntos);
    // Sin ir al cine ese día, todo sigue igual.
    const nuevosA = costesA.slice();
    const nuevosB = costesB.slice();
    const probar = (vistas: number, i: number, peliculas: number, a: number, b: number) => {
      const nuevoA = costesA[vistas]! + a;
      const conjunto = vistas | peliculas;
      const actualA = nuevosA[conjunto]!;
      if (nuevoA > actualA) return;
      const nuevoB = costesB[vistas]! + b;
      if (nuevoA === actualA && nuevoB >= nuevosB[conjunto]!) return;
      nuevosA[conjunto] = nuevoA;
      nuevosB[conjunto] = nuevoB;
      elegido[conjunto] = i + 1;
    };
    grupos.forEach(({ peliculas, finales, intermedias }, i) => {
      // Los días van del último al primero: si aún no se ha visto nada, este es el último del plan.
      const final = finales[criterio]!;
      probar(0, i, peliculas, final.a, final.b);
      if (dia === 0) return;
      const { a, b } = intermedias[criterio]!;
      // Recorre solo los conjuntos que no comparten ninguna película con el grupo.
      const demas = (conjuntos - 1) & ~peliculas;
      for (let vistas = demas; vistas > 0; vistas = (vistas - 1) & demas) probar(vistas, i, peliculas, a, b);
    });
    costesA = nuevosA;
    costesB = nuevosB;
    return elegido;
  });

  let mejor = 0;
  for (let conjunto = 1; conjunto < conjuntos; conjunto++) {
    const [a, b] = [costesA[conjunto]!, costesB[conjunto]!];
    if (a < costesA[mejor]! || (a === costesA[mejor]! && b < costesB[mejor]!)) mejor = conjunto;
  }

  // Se deshace el camino, empezando por el último grupo añadido.
  const pases: Pase[] = [];
  let vistas = mejor;
  for (let i = dias.length - 1; i >= 0; i--) {
    const grupo = dias[i]![elegidos[i]![vistas]! - 1];
    if (!grupo) continue;
    vistas &= ~grupo.peliculas;
    const { combinacion } = (vistas === 0 ? grupo.finales : grupo.intermedias)[criterio]!;
    for (let parte: Combinacion | null = combinacion; parte; parte = parte.anterior) pases.push(parte.ultimo.pase);
  }
  return pases.sort((a, b) => a.inicio - b.inicio);
}
