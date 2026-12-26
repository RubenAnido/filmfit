import { describe, expect, test } from "vitest";
import {
  escribirPreferencias, leerPreferencias, moverCine, PREFERENCIAS_POR_DEFECTO, validarPreferencias,
} from "./preferencias";

const ORDEN = ["nassica", "parquesur", "manoteras", "mendez-alvaro"];

test("lo guardado se recupera igual", () => {
  const preferencias = { cines: ORDEN, perfil: "arriesgado" } as const;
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
    expect(validarPreferencias({ cines: ORDEN, perfil: "relajado" })).toEqual({ cines: ORDEN, perfil: "relajado" });
  });
  test.each<[string, unknown]>([
    ["nada", null],
    ["un cine de menos", { cines: ORDEN.slice(1), perfil: "relajado" }],
    ["un cine repetido", { cines: [...ORDEN.slice(1), "parquesur"], perfil: "relajado" }],
    ["un cine de más", { cines: [...ORDEN, "otro"], perfil: "relajado" }],
    ["un perfil desconocido", { cines: ORDEN, perfil: "toString" }],
  ])("rechaza %s", (_, valor) => {
    expect(validarPreferencias(valor)).toBeNull();
  });
});

test("al mover un cine se salta los ocultos, que no pierden su lugar", () => {
  expect(moverCine(["a", "x", "b", "c"], "b", -1, ["a", "b", "c"])).toEqual(["b", "a", "x", "c"]);
  expect(moverCine(["a", "x", "b", "c"], "a", 1, ["a", "b", "c"])).toEqual(["x", "b", "a", "c"]);
  expect(moverCine(["x", "a", "b"], "a", -1, ["a", "b"])).toEqual(["x", "a", "b"]);
});
