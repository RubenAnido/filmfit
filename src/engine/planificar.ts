import { buscarMejores } from "./busqueda";
import { CRITERIOS } from "./costes";
import { comprobarDia, type Incumplimiento } from "./dia";
import { agruparHuecosPorDia, cabeEnHueco, comprobarHuecos, type ErrorDeHuecos } from "./huecos";
import type { Criterio, Hueco, Marca, Pase, Reglas } from "./tipos";

export interface Peticion {
  pases: Pase[];
  /** Marca por identificador de película. Las que no están nunca entran en un plan. */
  marcas: ReadonlyMap<string, Marca>;
  huecos: Hueco[];
  /** Cines de más a menos preferido. */
  cinesPreferidos: string[];
  reglas: Reglas;
  /** Identificadores de pases que deben estar en todos los planes. Se ignoran los de películas sin marcar. */
  fijados?: ReadonlySet<string>;
  /** Identificadores de pases que no se pueden proponer. */
  quitados?: ReadonlySet<string>;
}

/** Imprescindible que no entra en un plan y qué lo impide. */
export interface ImprescindibleFuera {
  peliculaId: string;
  /**
   * Reglas que se incumplirían al añadirla a este plan, en el pase que menos incumple.
   * "sin-pases": no se proyecta. "fuera-de-hueco": ningún pase cabe en los huecos.
   * "quitados": el usuario ha quitado todos los que cabían.
   */
  motivos: ("sin-pases" | "quitados" | Incumplimiento)[];
}

export interface Plan {
  /** Criterios en los que este plan es el mejor. */
  criterios: Criterio[];
  /** Pases por orden de hora. */
  pases: Pase[];
  imprescindiblesFuera: ImprescindibleFuera[];
}

export type MotivoSinPlanes =
  | ErrorDeHuecos
  | "sin-huecos"
  | "sin-marcadas"
  | "marcadas-sin-pases"
  | "ningun-pase-en-huecos"
  | "maximo-diario"
  | "quitados"
  | `fijados-${Incumplimiento}`;

export type Resultado =
  | { planes: Plan[]; sinPlanes: null }
  | { planes: []; sinPlanes: MotivoSinPlanes };

/** Propone hasta tres planes, uno por criterio; si varios coinciden, se unen en uno. */
export function planificar(peticion: Peticion): Resultado {
  const { marcas, huecos, cinesPreferidos, reglas, fijados = new Set(), quitados = new Set() } = peticion;
  const sinPlanes = (motivo: MotivoSinPlanes): Resultado => ({ planes: [], sinPlanes: motivo });

  const errorDeHuecos = comprobarHuecos(huecos);
  if (errorDeHuecos) return sinPlanes(errorDeHuecos);
  if (huecos.length === 0) return sinPlanes("sin-huecos");
  if (marcas.size === 0) return sinPlanes("sin-marcadas");

  const marcados = peticion.pases.filter((pase) => marcas.has(pase.peliculaId));
  if (marcados.length === 0) return sinPlanes("marcadas-sin-pases");

  const pasesFijados = marcados.filter((pase) => fijados.has(pase.id));
  const conflicto = comprobarFijados(pasesFijados, huecos, reglas);
  if (conflicto) return sinPlanes(`fijados-${conflicto}`);

  const enHuecos = marcados.filter((pase) => huecos.some((hueco) => cabeEnHueco(pase, hueco)));
  if (enHuecos.length === 0) return sinPlanes("ningun-pase-en-huecos");

  // De una película fijada solo se puede elegir el pase fijado; de las demás, los no quitados.
  const peliculasFijadas = new Set(pasesFijados.map((pase) => pase.peliculaId));
  const elegibles = enHuecos.filter((pase) =>
    peliculasFijadas.has(pase.peliculaId) ? fijados.has(pase.id) : !quitados.has(pase.id),
  );
  if (elegibles.length === 0) return sinPlanes("quitados");

  const dias = [...agruparHuecosPorDia(huecos).values()].map((huecosDelDia) => ({
    huecos: huecosDelDia,
    pases: elegibles.filter((pase) => huecosDelDia.some((hueco) => cabeEnHueco(pase, hueco))),
  }));

  const mejores = buscarMejores(dias, marcas, cinesPreferidos, reglas, peliculasFijadas);
  // Con algún pase que cabe, un plan de una película siempre es válido, salvo máximo 0.
  if (!mejores) return sinPlanes("maximo-diario");

  const planes = new Map<string, Plan>();
  for (const criterio of CRITERIOS) {
    const pases = mejores[criterio];
    const clave = pases.map((pase) => pase.id).join("|");
    const repetido = planes.get(clave);
    if (repetido) {
      repetido.criterios.push(criterio);
    } else {
      const imprescindiblesFuera = explicarFuera(pases, marcados, enHuecos, marcas, dias, reglas);
      planes.set(clave, { criterios: [criterio], pases, imprescindiblesFuera });
    }
  }
  return { planes: [...planes.values()], sinPlanes: null };
}

/**
 * Primera regla que incumplen los pases fijados, o null si se pueden ver juntos.
 * Basta con mirarlos a ellos solos: añadir más películas nunca arregla un incumplimiento.
 */
function comprobarFijados(pasesFijados: Pase[], huecos: Hueco[], reglas: Reglas): Incumplimiento | null {
  if (!pasesFijados.every((pase) => huecos.some((hueco) => cabeEnHueco(pase, hueco)))) return "fuera-de-hueco";
  // Entre días distintos, `comprobarDia` no lo vería.
  if (new Set(pasesFijados.map((pase) => pase.peliculaId)).size < pasesFijados.length) return "repetida";

  for (const huecosDelDia of agruparHuecosPorDia(huecos).values()) {
    const delDia = pasesFijados.filter((pase) => huecosDelDia.some((hueco) => cabeEnHueco(pase, hueco)));
    const [incumplimiento] = comprobarDia(delDia, huecosDelDia, reglas);
    if (incumplimiento) return incumplimiento;
  }
  return null;
}

function explicarFuera(
  plan: Pase[],
  marcados: Pase[],
  enHuecos: Pase[],
  marcas: ReadonlyMap<string, Marca>,
  dias: { huecos: Hueco[]; pases: Pase[] }[],
  reglas: Reglas,
): ImprescindibleFuera[] {
  const incluidas = new Set(plan.map((pase) => pase.peliculaId));
  const fuera = [...marcas].filter(([id, marca]) => marca === "imprescindible" && !incluidas.has(id));

  return fuera.map(([peliculaId]) => {
    if (!marcados.some((pase) => pase.peliculaId === peliculaId)) {
      return { peliculaId, motivos: ["sin-pases"] };
    }
    // Se prueba a añadir cada pase al plan para ver qué regla lo impide.
    const intentos = dias.flatMap((dia) => {
      const delDia = plan.filter((pase) => dia.huecos.some((hueco) => cabeEnHueco(pase, hueco)));
      return dia.pases
        .filter((pase) => pase.peliculaId === peliculaId)
        .map((pase) => comprobarDia([...delDia, pase], dia.huecos, reglas));
    });
    if (intentos.length === 0) {
      const cabia = enHuecos.some((pase) => pase.peliculaId === peliculaId);
      return { peliculaId, motivos: [cabia ? "quitados" : "fuera-de-hueco"] };
    }
    return { peliculaId, motivos: intentos.reduce((a, b) => (b.length < a.length ? b : a)) };
  });
}
