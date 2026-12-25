import { describe, expect, test } from "vitest";
import { hueco, pase } from "./ayudas-prueba";
import { compararMedidas, CRITERIOS, posicionDeCine, type Medidas } from "./busqueda";
import { comprobarDia } from "./dia";
import { agruparHuecosPorDia, cabeEnHueco, MINUTOS_POR_DIA } from "./huecos";
import { planificar, type Peticion } from "./planificar";
import { finDePelicula } from "./tiempos";
import { REGLAS_POR_DEFECTO, type Hueco, type Marca, type Pase } from "./tipos";

const CINES = ["manoteras", "mendez-alvaro", "nassica", "parquesur"];

function pelicula(peliculaId: string, inicio: string, cineId?: string, duracion?: number): Pase {
  return { ...pase(inicio, cineId, duracion), id: `${peliculaId}-${cineId}-${inicio}`, peliculaId };
}

function pedir(
  pases: Pase[],
  marcas: Record<string, Marca>,
  huecos: Hueco[],
  reglas = REGLAS_POR_DEFECTO,
): Peticion {
  return { pases, marcas: new Map(Object.entries(marcas)), huecos, cinesPreferidos: CINES, reglas };
}

const peliculas = (pases: Pase[]) => pases.map((p) => p.peliculaId);

describe("qué películas entran", () => {
  test("nunca entra una película sin marcar", () => {
    const { planes } = planificar(
      pedir([pelicula("A", "18:00"), pelicula("B", "20:18")], { A: "me-apetece" }, [hueco("17:00", "25:00")]),
    );
    expect(planes.map((p) => peliculas(p.pases))).toEqual([["A"]]);
  });

  test("una imprescindible gana a varias 'me apetece'", () => {
    const pases = [pelicula("I", "18:00", "manoteras", 180), pelicula("A", "17:00"), pelicula("B", "19:18")];
    const { planes } = planificar(
      pedir(pases, { I: "imprescindible", A: "me-apetece", B: "me-apetece" }, [hueco("17:00", "22:00")]),
    );
    expect(planes.map((p) => peliculas(p.pases))).toEqual([["I"]]);
  });

  test("no repite película en días distintos", () => {
    const pases = [pelicula("A", "18:00"), pelicula("A", "42:00")];
    const { planes } = planificar(
      pedir(pases, { A: "imprescindible" }, [hueco("17:00", "22:00"), hueco("41:00", "46:00")]),
    );
    for (const plan of planes) expect(plan.pases).toHaveLength(1);
  });
});

describe("alternativas", () => {
  const huecos = [hueco("16:00", "23:00"), hueco("40:00", "47:00")]; // dos tardes
  const marcas: Record<string, Marca> = { A: "imprescindible", B: "imprescindible" };

  test("cada criterio elige su plan", () => {
    const pases = [
      // Un solo día, en el segundo y en el cine menos preferido.
      pelicula("A", "40:00", "parquesur"),
      pelicula("B", "42:18", "parquesur"),
      // Dos días, el segundo acaba pronto.
      pelicula("A", "16:00", "nassica"),
      pelicula("B", "40:05", "nassica"),
      // Dos días en el cine favorito, más tarde.
      pelicula("A", "17:00", "manoteras"),
      pelicula("B", "44:00", "manoteras"),
    ];
    const { planes } = planificar(pedir(pases, marcas, huecos));
    const por = Object.fromEntries(planes.flatMap((p) => p.criterios.map((c) => [c, p.pases.map((x) => x.id)])));
    expect(por).toEqual({
      "mas-compacto": ["A-parquesur-40:00", "B-parquesur-42:18"],
      // A igual hora de fin, desempata el cine preferido.
      "acaba-antes": ["A-manoteras-17:00", "B-nassica-40:05"],
      "cines-favoritos": ["A-manoteras-17:00", "B-manoteras-44:00"],
    });
  });

  test("si los criterios coinciden, hay un solo plan con todas las etiquetas", () => {
    const { planes } = planificar(pedir([pelicula("A", "16:00"), pelicula("B", "18:18")], marcas, huecos));
    expect(planes).toHaveLength(1);
    expect(planes[0]!.criterios).toEqual(CRITERIOS);
  });
});

describe("imprescindibles que quedan fuera", () => {
  const marcas: Record<string, Marca> = { A: "imprescindible", B: "imprescindible" };
  const tarde = [hueco("17:00", "25:00")];

  test.each<[string, Pase[], Peticion["reglas"], string[]]>([
    ["no se proyecta", [], REGLAS_POR_DEFECTO, ["sin-pases"]],
    ["no cabe en los huecos", [pelicula("B", "12:00")], REGLAS_POR_DEFECTO, ["fuera-de-hueco"]],
    ["no deja margen", [pelicula("B", "18:05")], REGLAS_POR_DEFECTO, ["sin-margen"]],
    ["no deja cenar", [pelicula("B", "21:00")], REGLAS_POR_DEFECTO, ["sin-cena"]],
    ["supera el máximo", [pelicula("B", "20:18")], { ...REGLAS_POR_DEFECTO, maximoPorDia: 1 }, ["maximo-diario"]],
  ])("%s", (_, pasesB, reglas, motivos) => {
    const { planes } = planificar(pedir([pelicula("A", "18:00"), ...pasesB], marcas, tarde, reglas));
    const conA = planes.find((p) => peliculas(p.pases).includes("A"))!;
    expect(conA.imprescindiblesFuera).toEqual([{ peliculaId: "B", motivos }]);
  });
});

describe("sin planes, se explica el motivo", () => {
  const A = pelicula("A", "18:00");
  const marcada: Record<string, Marca> = { A: "me-apetece" };
  const tarde = [hueco("17:00", "22:00")];

  test.each<[string, Peticion]>([
    ["sin-huecos", pedir([A], marcada, [])],
    ["sin-marcadas", pedir([A], {}, tarde)],
    ["marcadas-sin-pases", pedir([], marcada, tarde)],
    ["ningun-pase-en-huecos", pedir([A], marcada, [hueco("10:00", "14:00")])],
    ["solapados", pedir([A], marcada, [...tarde, hueco("21:00", "23:00")])],
    ["fin-no-posterior", pedir([A], marcada, [hueco("22:00", "17:00")])],
    ["maximo-diario", pedir([A], marcada, tarde, { ...REGLAS_POR_DEFECTO, maximoPorDia: 0 })],
  ])("%s", (motivo, peticion) => {
    expect(planificar(peticion)).toEqual({ planes: [], sinPlanes: motivo });
  });
});

/** Generador con semilla: los casos son variados, pero siempre los mismos. */
function azar(semilla: number) {
  let s = semilla;
  return (max: number) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return Math.floor((s / 2 ** 32) * max);
  };
}

test("coincide con una búsqueda exhaustiva en 300 casos pequeños", () => {
  let conVariosPlanes = 0;
  let variosDias = 0;
  for (let semilla = 1; semilla <= 300; semilla++) {
    const n = azar(semilla * 7919);
    const pases = Array.from({ length: 11 }, (_, i): Pase => ({
      id: `p${i}`,
      peliculaId: `F${n(5)}`,
      cineId: CINES[n(4)]!,
      inicio: n(3) * MINUTOS_POR_DIA + 720 + n(144) * 5,
      duracion: 80 + n(80),
    }));
    const marcas = new Map<string, Marca>(
      [0, 1, 2, 3].map((i) => [`F${i}`, n(2) ? "imprescindible" : "me-apetece"]),
    );
    const huecos = [0, 1, 2].map((d) => ({
      inicio: d * MINUTOS_POR_DIA + 720 + n(5) * 60,
      fin: d * MINUTOS_POR_DIA + 1320 + n(5) * 60,
    }));
    const peticion: Peticion = {
      pases, marcas, huecos, cinesPreferidos: CINES,
      reglas: { ...REGLAS_POR_DEFECTO, maximoPorDia: 1 + n(3) },
    };

    const esperado = exhaustiva(peticion);
    const { planes } = planificar(peticion);
    if (planes.length > 1) conVariosPlanes++;
    if (planes.some((p) => medir(p.pases, peticion).dias > 1)) variosDias++;
    for (const criterio of CRITERIOS) {
      const plan = planes.find((p) => p.criterios.includes(criterio));
      const obtenido = plan ? medir(plan.pases, peticion) : null;
      expect(obtenido, `semilla ${semilla}, ${criterio}`).toEqual(esperado[criterio] ?? null);
    }
  }
  // Los casos deben ser interesantes, no todos triviales.
  expect(conVariosPlanes).toBeGreaterThan(50);
  expect(variosDias).toBeGreaterThan(50);
});

function medir(pases: Pase[], { marcas, huecos, cinesPreferidos }: Peticion) {
  const orden = [...pases].sort((a, b) => a.inicio - b.inicio);
  const dias = [...agruparHuecosPorDia(huecos).values()]
    .map((hs) => orden.filter((p) => hs.some((h) => cabeEnHueco(p, h))))
    .filter((ps) => ps.length > 0);
  const medidas: Medidas = {
    dias: dias.length,
    tiempoMuerto: dias.flatMap((ps) => ps.slice(1).map((p, i) => p.inicio - finDePelicula(ps[i]!))).reduce((a, b) => a + b, 0),
    cines: orden.reduce((s, p) => s + posicionDeCine(p.cineId, cinesPreferidos), 0),
    fin: Math.max(...orden.map(finDePelicula)),
    inicios: orden.reduce((s, p) => s + p.inicio, 0),
  };
  const imprescindibles = orden.filter((p) => marcas.get(p.peliculaId) === "imprescindible").length;
  return { ...medidas, imprescindibles, meApetece: orden.length - imprescindibles };
}

/** Prueba todos los subconjuntos de pases. Lenta, pero fácil de comprobar a simple vista. */
function exhaustiva(peticion: Peticion) {
  const { pases, marcas, huecos, reglas } = peticion;
  const dias = [...agruparHuecosPorDia(huecos).values()];
  const mejores: Partial<Record<string, ReturnType<typeof medir>>> = {};
  for (let mascara = 1; mascara < 2 ** pases.length; mascara++) {
    const elegidos = pases.filter((_, i) => mascara & (1 << i));
    if (elegidos.some((p) => !marcas.has(p.peliculaId))) continue;
    if (new Set(peliculas(elegidos)).size < elegidos.length) continue;
    if (elegidos.some((p) => !huecos.some((h) => cabeEnHueco(p, h)))) continue;
    const valido = dias.every(
      (hs) => comprobarDia(elegidos.filter((p) => hs.some((h) => cabeEnHueco(p, h))), hs, reglas).length === 0,
    );
    if (!valido) continue;
    const candidato = medir(elegidos, peticion);
    for (const criterio of CRITERIOS) {
      const actual = mejores[criterio];
      const diferencia = actual
        ? actual.imprescindibles - candidato.imprescindibles ||
          actual.meApetece - candidato.meApetece ||
          compararMedidas(candidato, actual, criterio)
        : -1;
      if (diferencia < 0) mejores[criterio] = candidato;
    }
  }
  return mejores;
}

/** Fin de semana ficticio: 4 cines, 25 películas, tres huecos largos. */
function finDeSemana(marcadas: number, imprescindibles: number): Peticion {
  const n = azar(42);
  const pases: Pase[] = [];
  const duraciones = Array.from({ length: Math.max(25, marcadas) }, () => 85 + n(80));
  for (let dia = 0; dia < 3; dia++) {
    for (const cineId of CINES) {
      duraciones.forEach((duracion, f) => {
        for (let s = 0; s < 4; s++) {
          const inicio = dia * MINUTOS_POR_DIA + 720 + s * 165 + n(33) * 5;
          pases.push({ id: `${dia}-${cineId}-${f}-${s}`, peliculaId: `F${f}`, cineId, inicio, duracion });
        }
      });
    }
  }
  const marcas = new Map<string, Marca>(
    Array.from({ length: marcadas }, (_, f) => [`F${f}`, f < imprescindibles ? "imprescindible" : "me-apetece"]),
  );
  const huecos = [[17, 25], [36, 49], [60, 71]].map(([a, b]) => ({ inicio: a! * 60, fin: b! * 60 }));
  return { pases, marcas, huecos, cinesPreferidos: CINES, reglas: REGLAS_POR_DEFECTO };
}

test("un fin de semana de cuatro cines (1.200 pases, 12 marcadas) tarda menos de 5 s", () => {
  const inicio = performance.now();
  const { planes } = planificar(finDeSemana(12, 4));
  expect(performance.now() - inicio).toBeLessThan(5000);
  expect(planes.length).toBeGreaterThan(0);
}, 15_000);
