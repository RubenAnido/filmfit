import { describe, expect, test } from "vitest";
import { cargarCartelera } from "@/data/cartelera";
import { aMinutos } from "@/data/fechas";
import { leerHorarios } from "@/data/horarios";
import * as planes from "./obtener-planes";
import { PREFERENCIAS_POR_DEFECTO } from "./preferencias";

type Cartelera = ReturnType<typeof cartelera>;
/** Antes de todos los pases de las pruebas. */
const ANTES = aMinutos("2027-01-08", "10:00")!;
const obtenerPlanes = (datos: Cartelera, solicitud: unknown, ahora = ANTES) => planes.obtenerPlanes(datos, solicitud, ahora);
const obtenerAlternativas = (datos: Cartelera, id: string, huecos: unknown, ahora = ANTES) =>
  planes.obtenerAlternativas(datos, id, huecos, ahora);

function cartelera(...lineas: string[]) {
  const cabecera = "cine_id,fecha,hora,pelicula_id,titulo,director,fecha_estreno_es,duracion_min,version,formato";
  const lectura = leerHorarios([cabecera, ...lineas].join("\n"));
  if (!lectura.ok) throw new Error(lectura.errores[0]!.mensaje);
  return lectura.cartelera;
}

const FARO = "manoteras,2027-01-08,18:00,F1,El faro,,,120,VOSE,";
const TREN = "nassica,2027-01-09,00:30,F2,El tren,,,90,,";
const viernes = { fecha: "2027-01-08", inicio: "17:00", fin: "03:00" };

test("prepara el plan para mostrarlo, con la madrugada en el día del hueco", () => {
  const respuesta = obtenerPlanes(cartelera(FARO, TREN), {
    marcas: { F1: "imprescindible", F2: "me-apetece" },
    huecos: [viernes],
  });
  expect(respuesta).toEqual({
    ok: true,
    planes: [
      {
        criterios: ["mas-compacto", "acaba-antes", "cines-favoritos"],
        dias: [
          {
            fecha: "2027-01-08",
            huecos: [{ desde: 17 * 60, hasta: 27 * 60 }],
            pases: [
              expect.objectContaining({ titulo: "El faro", cine: "Manoteras", version: "VOSE", inicio: "18:00", fin: "20:13", tramo: { desde: 1080, hasta: 1213 } }),
              expect.objectContaining({ titulo: "El tren", cine: "Nassica", inicio: "00:30", fin: "02:13", tramo: { desde: 1470, hasta: 1573 } }),
            ],
          },
        ],
        imprescindiblesFuera: [],
      },
    ],
  });
});

test("explica qué imprescindible queda fuera", () => {
  const respuesta = obtenerPlanes(cartelera(FARO, TREN), {
    marcas: { F1: "imprescindible", F2: "imprescindible" },
    huecos: [{ ...viernes, fin: "23:00" }],
  });
  expect(respuesta.ok && respuesta.planes[0]!.imprescindiblesFuera).toEqual([
    { titulo: "El tren", motivo: "ningún pase cabe en tu disponibilidad" },
  ]);
});

describe("ajustes", () => {
  const TARDE = FARO.replace("18:00", "20:00");
  const datos = cartelera(FARO, TARDE);
  const [primero, segundo] = datos.pases.map((pase) => pase.id);
  const horas = (ajustes: object) => {
    const respuesta = obtenerPlanes(datos, { marcas: { F1: "imprescindible" }, huecos: [viernes], ...ajustes });
    return respuesta.ok ? respuesta.planes.map((p) => p.dias[0]!.pases.map((x) => x.inicio)) : respuesta.mensaje;
  };

  test("fijar y quitar llegan al motor", () => {
    expect(horas({})).toEqual([["18:00"]]);
    expect(horas({ fijados: [segundo] })).toEqual([["20:00"]]);
    expect(horas({ quitados: [primero] })).toEqual([["20:00"]]);
  });

  test("explica por qué no hay planes", () => {
    expect(horas({ fijados: [primero, segundo] })).toContain("dos pases de la misma película");
    expect(horas({ quitados: [primero, segundo] })).toContain("Has quitado todos los pases");
  });
});

describe("preferencias", () => {
  const cines = ["nassica", "manoteras", "mendez-alvaro", "parquesur"];
  const pedir = (lineas: string[], marcas: object, preferencias: object) => {
    const respuesta = obtenerPlanes(cartelera(...lineas), { marcas, huecos: [viernes], preferencias: { ...PREFERENCIAS_POR_DEFECTO, ...preferencias } });
    if (!respuesta.ok) throw new Error(respuesta.mensaje);
    return respuesta.planes[0]!.dias[0]!.pases.map((p) => `${p.cine} ${p.inicio}`);
  };

  test("a igualdad de todo lo demás, se elige el cine favorito", () => {
    const lineas = [FARO, FARO.replace("manoteras", "nassica")];
    const marcas = { F1: "me-apetece" };
    expect(pedir(lineas, marcas, { cines, perfil: "relajado" })).toEqual(["Nassica 18:00"]);
    expect(pedir(lineas, marcas, { cines: [...cines].reverse(), perfil: "relajado" })).toEqual(["Manoteras 18:00"]);
  });

  test.each([
    ["arriesgado", "20:13", 2],
    ["relajado", "20:17", 1],
    ["relajado", "20:18", 2],
    ["muy-relajado", "20:37", 1],
    ["muy-relajado", "20:38", 2],
  ])("con perfil %s y otro pase a las %s caben %i películas", (perfil, hora, cuantas) => {
    const lineas = [FARO, FARO.replace("18:00,F1", `${hora},F2`)];
    expect(pedir(lineas, { F1: "me-apetece", F2: "me-apetece" }, { cines, perfil })).toHaveLength(cuantas);
  });
});

test("las alternativas son los pases de la película que caben en los huecos", () => {
  const datos = cartelera(FARO, FARO.replace("18:00", "12:00"), FARO.replace("manoteras", "nassica"), TREN);
  const compacto = (huecos: unknown) =>
    obtenerAlternativas(datos, "F1", huecos).map((d) => [d.fecha, ...d.cines.map((c) => `${c.nombre} ${c.pases.map((p) => p.hora)}`)]);
  expect(compacto([viernes])).toEqual([["2027-01-08", "Manoteras 18:00", "Nassica 18:00"]]);
  expect(compacto("X")).toEqual([]);
});

describe("filtros", () => {
  const DOBLADA = FARO.replace("VOSE", "DOBLADA").replace("18:00", "19:00");
  const datos = cartelera(FARO, DOBLADA, TREN);
  const cines = ["manoteras", "nassica"];
  const pedir = (extra: object) =>
    obtenerPlanes(datos, { marcas: { F1: "imprescindible", F2: "imprescindible" }, huecos: [viernes], ...extra });
  const pases = (extra: object) => {
    const respuesta = pedir(extra);
    return respuesta.ok ? respuesta.planes[0]!.dias[0]!.pases.map((p) => `${p.inicio} ${p.version}`) : respuesta.mensaje;
  };

  test("sin indicarlos, no se proponen pases doblados", () => {
    expect(pases({})).toEqual(["18:00 VOSE", "00:30 SIN_MARCA"]);
  });

  test("solo se proponen pases del idioma y el cine elegidos", () => {
    expect(pases({ filtros: { versiones: ["DOBLADA"], cines } })).toEqual(["19:00 DOBLADA"]);
    expect(pases({ filtros: { versiones: ["VOSE", "SIN_MARCA"], cines: ["nassica"] } })).toEqual(["00:30 SIN_MARCA"]);
  });

  test("una imprescindible sin pases por los filtros queda fuera, con el motivo", () => {
    const respuesta = pedir({ filtros: { versiones: ["VOSE"], cines } });
    expect(respuesta.ok && respuesta.planes[0]!.imprescindiblesFuera).toEqual([
      { titulo: "El tren", motivo: "no le quedan pases con tus filtros" },
    ]);
  });

  test("si no queda ningún pase, se explica", () => {
    expect(pases({ filtros: { versiones: ["DOBLADA"], cines: ["parquesur"] } })).toContain("no les quedan pases con tus filtros");
  });

  test("un pase fijado que los filtros excluyen no se ignora: se explica", () => {
    const doblado = datos.pases.find((pase) => pase.version === "DOBLADA")!.id;
    expect(pases({ fijados: [doblado] })).toContain("tus filtros excluyen");
    expect(pases({ fijados: [doblado], filtros: { versiones: ["DOBLADA"], cines } })).toEqual(["19:00 DOBLADA"]);
  });
});

describe("solicitudes que se rechazan", () => {
  const marcas = { F1: "imprescindible" };
  test.each<[string, unknown, string]>([
    ["vacía", null, "no es correcta"],
    ["película desconocida", { marcas: { X: "imprescindible" }, huecos: [viernes] }, "no es correcta"],
    ["marca desconocida", { marcas: { F1: "otra" }, huecos: [viernes] }, "no es correcta"],
    ["pase fijado desconocido", { marcas, huecos: [viernes], fijados: ["X"] }, "no es correcta"],
    ["pases quitados que no son una lista", { marcas, huecos: [viernes], quitados: "X" }, "no es correcta"],
    ["preferencias incompletas", { marcas, huecos: [viernes], preferencias: { cines: ["nassica"], perfil: "relajado" } }, "no es correcta"],
    ["filtros sin ningún cine", { marcas, huecos: [viernes], filtros: { versiones: ["VOSE"], cines: [] } }, "no es correcta"],
    ["hueco nulo", { marcas, huecos: [null] }, "no es correcta"],
    ["hora sin rellenar", { marcas, huecos: [{ ...viernes, inicio: "" }] }, "Completa la fecha"],
    ["misma hora", { marcas, huecos: [{ ...viernes, fin: "17:00" }] }, "misma hora"],
    ["sin huecos", { marcas, huecos: [] }, "Añade al menos una franja"],
    ["sin marcas", { marcas: {}, huecos: [viernes] }, "Marca al menos una película"],
    ["solapados", { marcas, huecos: [viernes, viernes] }, "se solapan"],
    ["demasiados huecos", { marcas, huecos: Array(11).fill(viernes) }, "10 franjas como máximo"],
    [
      "demasiados días",
      { marcas, huecos: ["08", "09", "10", "11", "12", "13", "14", "15"].map((d) => ({ ...viernes, fecha: `2027-01-${d}` })) },
      "7 días como máximo",
    ],
  ])("%s", (_, solicitud, mensaje) => {
    expect(obtenerPlanes(cartelera(FARO), solicitud)).toEqual({ ok: false, mensaje: expect.stringContaining(mensaje) });
  });

  test("demasiadas películas", () => {
    const muchas = Array.from({ length: 16 }, (_, i) => FARO.replace("F1", `F${i}`));
    const todas = Object.fromEntries(muchas.map((_, i) => [`F${i}`, "me-apetece"]));
    const respuesta = obtenerPlanes(cartelera(...muchas), { marcas: todas, huecos: [viernes] });
    expect(respuesta).toEqual({ ok: false, mensaje: expect.stringContaining("15 películas") });
  });
});

test("la demo da planes con todas sus películas marcadas en tres días", () => {
  const demo = cargarCartelera().cartelera;
  const respuesta = obtenerPlanes(demo, {
    marcas: Object.fromEntries(demo.peliculas.map((p) => [p.id, "me-apetece"])),
    huecos: ["08", "09", "10"].map((d) => ({ fecha: `2027-01-${d}`, inicio: "16:00", fin: "01:00" })),
  });
  expect(respuesta.ok).toBe(true);
});

describe("al pasar el tiempo", () => {
  const TARDE = FARO.replace("18:00", "20:00");
  const datos = cartelera(FARO, TARDE);
  const [primero, segundo] = datos.pases.map((pase) => pase.id);
  const a = (hora: string, dia = "08") => aMinutos(`2027-01-${dia}`, hora)!;
  const planificar = (ahora: number, ajustes: object = {}) => {
    const respuesta = obtenerPlanes(datos, { marcas: { F1: "imprescindible" }, huecos: [viernes], ...ajustes }, ahora);
    return respuesta.ok ? respuesta.planes.map((p) => p.dias[0]!.pases[0]!.inicio) : respuesta.mensaje;
  };

  test("no se proponen pases empezados, aunque el hueco empezara antes", () => {
    expect(planificar(a("17:59"), { quitados: [segundo] })).toEqual(["18:00"]);
    expect(planificar(a("18:00"))).toEqual(["20:00"]);
    expect(planificar(a("20:00"))).toMatch(/no les quedan pases/);
  });

  test("un pase fijado que ya ha empezado se explica; uno quitado no estorba", () => {
    expect(planificar(a("18:00"), { fijados: [primero] })).toMatch(/fijado que ya ha empezado/);
    expect(planificar(a("18:00"), { quitados: [primero] })).toEqual(["20:00"]);
  });

  test("un hueco terminado se avisa; el de anoche vale mientras dure", () => {
    expect(planificar(a("02:59", "09"))).toMatch(/no les quedan pases/);
    expect(planificar(a("03:00", "09"))).toMatch(/franja que ya ha terminado/);
  });

  test("para cambiar un pase solo se ofrecen los que quedan", () => {
    const horas = (ahora: number) =>
      obtenerAlternativas(datos, "F1", [viernes], ahora).flatMap((d) => d.cines.flatMap((c) => c.pases.map((p) => p.hora)));
    expect(horas(a("17:59"))).toEqual(["18:00", "20:00"]);
    expect(horas(a("18:00"))).toEqual(["20:00"]);
  });
});

describe("máximo diario y pausas", () => {
  // La primera acaba a las 20:13: antes de la segunda solo quedan 30 minutos de la franja de cena.
  const datos = cartelera(FARO, FARO.replace("18:00", "21:00").replace("F1", "F3"));
  const cuantas = (cambio: object) => {
    const respuesta = obtenerPlanes(datos, {
      marcas: { F1: "imprescindible", F3: "imprescindible" },
      huecos: [viernes],
      preferencias: { ...PREFERENCIAS_POR_DEFECTO, ...cambio },
    });
    if (!respuesta.ok) throw new Error(respuesta.mensaje);
    const [plan] = respuesta.planes;
    return [plan!.dias[0]!.pases.length, plan!.imprescindiblesFuera[0]?.motivo];
  };

  test("la pausa elegida decide si caben las dos", () => {
    expect(cuantas({})).toEqual([1, "no dejaría tiempo para cenar"]);
    expect(cuantas({ pausas: { comida: 45, cena: 30 } })).toEqual([2, undefined]);
    expect(cuantas({ pausas: { comida: 45, cena: 0 } })).toEqual([2, undefined]);
  });

  test("con una al día, la otra queda fuera por el máximo", () => {
    expect(cuantas({ maximoPorDia: 1, pausas: { comida: 0, cena: 0 } })).toEqual([1, "se superaría el máximo de películas por día"]);
  });
});
