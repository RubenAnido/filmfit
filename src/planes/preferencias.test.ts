import { describe, expect, test } from "vitest";
import { REGLAS_POR_DEFECTO } from "@/engine/tipos";
import {
  escribirPreferencias, leerPreferencias, moverCine, PREFERENCIAS_POR_DEFECTO, reglasDe, validarPreferencias,
} from "./preferencias";

const ORDEN = ["nassica", "parquesur", "manoteras", "mendez-alvaro"];
const OTRAS = { maximoPorDia: 5, pausas: { comida: 0, cena: 90 } };

test("lo guardado se recupera igual", () => {
  const preferencias = { cines: ORDEN, perfil: "arriesgado", ...OTRAS } as const;
  expect(leerPreferencias(escribirPreferencias({ ...preferencias }))).toEqual(preferencias);
});

test.each([
  ["nada guardado", null],
  ["texto dañado", "{"],
  ["otra versión", JSON.stringify({ version: 2, cines: ORDEN, perfil: "arriesgado" })],
  ["tipos incorrectos", JSON.stringify({ version: 1, cines: 3, perfil: [] })],
])("con %s se usan los valores por defecto", (_, texto) => {
  expect(leerPreferencias(texto)).toEqual(PREFERENCIAS_POR_DEFECTO);
});

test("ignora cines desconocidos o repetidos y añade al final los que falten", () => {
  const texto = JSON.stringify({ version: 1, cines: ["parquesur", "otro", "parquesur", "nassica"], perfil: "muy-relajado" });
  expect(leerPreferencias(texto)).toEqual({
    cines: ["parquesur", "nassica", "manoteras", "mendez-alvaro"],
    perfil: "muy-relajado",
    // Así se guardaban antes de poder elegir el máximo y las pausas.
    maximoPorDia: 3,
    pausas: { comida: 45, cena: 45 },
  });
});

test("un máximo o una pausa dañados no afectan a lo demás", () => {
  const texto = JSON.stringify({ version: 1, cines: ORDEN, perfil: "arriesgado", maximoPorDia: 99, pausas: { comida: "0", cena: 0 } });
  expect(leerPreferencias(texto)).toEqual({
    cines: ORDEN, perfil: "arriesgado", maximoPorDia: 3, pausas: { comida: 45, cena: 0 },
  });
});

test("las preferencias por defecto son las reglas por defecto, y 0 minutos quita la pausa", () => {
  expect(reglasDe(PREFERENCIAS_POR_DEFECTO)).toEqual(REGLAS_POR_DEFECTO);
  expect(reglasDe({ cines: ORDEN, perfil: "relajado", ...OTRAS })).toEqual({
    perfil: "relajado",
    maximoPorDia: 5,
    pausas: [{ nombre: "cena", desde: 20 * 60 + 30, hasta: 23 * 60, minimo: 90 }],
  });
});

test("mueve un cine un puesto y en los extremos no cambia nada", () => {
  expect(moverCine(["a", "b", "c"], "b", -1)).toEqual(["b", "a", "c"]);
  expect(moverCine(["a", "b", "c"], "b", 1)).toEqual(["a", "c", "b"]);
  expect(moverCine(["a", "b", "c"], "a", -1)).toEqual(["a", "b", "c"]);
  expect(moverCine(["a", "b", "c"], "c", 1)).toEqual(["a", "b", "c"]);
});

describe("validación en el servidor", () => {
  test("acepta los cuatro cines en cualquier orden", () => {
    const preferencias = { cines: ORDEN, perfil: "relajado", ...OTRAS };
    expect(validarPreferencias({ ...preferencias, otra: 1 })).toEqual(preferencias);
  });
  test.each<[string, unknown]>([
    ["nada", null],
    ["un cine de menos", { cines: ORDEN.slice(1), perfil: "relajado", ...OTRAS }],
    ["un cine repetido", { cines: [...ORDEN.slice(1), "parquesur"], perfil: "relajado", ...OTRAS }],
    ["un cine de más", { cines: [...ORDEN, "otro"], perfil: "relajado", ...OTRAS }],
    ["un perfil desconocido", { cines: ORDEN, perfil: "toString", ...OTRAS }],
    ["un máximo fuera de los permitidos", { cines: ORDEN, perfil: "relajado", ...OTRAS, maximoPorDia: 6 }],
    ["una pausa negativa", { cines: ORDEN, perfil: "relajado", ...OTRAS, pausas: { comida: -30, cena: 45 } }],
    ["una pausa sin indicar", { cines: ORDEN, perfil: "relajado", ...OTRAS, pausas: { comida: 45 } }],
    ["ni máximo ni pausas", { cines: ORDEN, perfil: "relajado" }],
  ])("rechaza %s", (_, valor) => {
    expect(validarPreferencias(valor)).toBeNull();
  });
});

test("mueve un cine varios puestos de una vez", () => {
  expect(moverCine(["a", "b", "c", "d"], "a", 2)).toEqual(["b", "c", "a", "d"]);
  expect(moverCine(["a", "b", "c", "d"], "d", -3)).toEqual(["d", "a", "b", "c"]);
  expect(moverCine(["a", "b", "c"], "a", 3)).toEqual(["a", "b", "c"]);
  expect(moverCine(["a", "x", "b", "c"], "a", 2, ["a", "b", "c"])).toEqual(["x", "b", "c", "a"]);
});

test("al mover un cine se salta los ocultos, que no pierden su lugar", () => {
  expect(moverCine(["a", "x", "b", "c"], "b", -1, ["a", "b", "c"])).toEqual(["b", "a", "x", "c"]);
  expect(moverCine(["a", "x", "b", "c"], "a", 1, ["a", "b", "c"])).toEqual(["x", "b", "a", "c"]);
  expect(moverCine(["x", "a", "b"], "a", -1, ["a", "b"])).toEqual(["x", "a", "b"]);
});
