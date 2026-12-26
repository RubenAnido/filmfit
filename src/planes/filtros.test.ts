import { describe, expect, test } from "vitest";
import type { DiaDePases, PeliculaVista } from "./cartelera-vista";
import {
  alternar, disponibilidad, escribirFiltros, filtrarDias, FILTROS_POR_DEFECTO, leerFiltros, validarFiltros, VERSIONES,
  type Filtros,
} from "./filtros";

const soloDobladaEnNassica: Filtros = { versiones: ["DOBLADA"], cines: ["nassica"] };
const todo: Filtros = { versiones: VERSIONES, cines: FILTROS_POR_DEFECTO.cines };

test("lo guardado se recupera igual", () => {
  expect(leerFiltros(escribirFiltros(soloDobladaEnNassica))).toEqual(soloDobladaEnNassica);
});

test.each([
  ["nada guardado", null],
  ["texto dañado", "{"],
  ["otra versión", JSON.stringify({ version: 2, ...soloDobladaEnNassica })],
  ["listas vacías", JSON.stringify({ version: 1, versiones: [], cines: [] })],
  ["valores desconocidos", JSON.stringify({ version: 1, versiones: ["VO"], cines: "nassica" })],
])("con %s se usan los valores por defecto", (_, texto) => {
  expect(leerFiltros(texto)).toEqual(FILTROS_POR_DEFECTO);
});

test("de lo guardado se aprovecha lo conocido", () => {
  const texto = JSON.stringify({ version: 1, versiones: ["DOBLADA", "X"], cines: ["parquesur", "cerrado"] });
  expect(leerFiltros(texto)).toEqual({ versiones: ["DOBLADA"], cines: ["parquesur"] });
});

test("se activa y desactiva cada valor, salvo el último", () => {
  expect(alternar(["VOSE", "DOBLADA"], "CASTELLANO", VERSIONES)).toEqual(["VOSE", "CASTELLANO", "DOBLADA"]);
  expect(alternar(["VOSE", "DOBLADA"], "VOSE", VERSIONES)).toEqual(["DOBLADA"]);
  expect(alternar(["DOBLADA"], "DOBLADA", VERSIONES)).toEqual(["DOBLADA"]);
});

describe("validación en el servidor", () => {
  test("acepta valores conocidos", () => {
    expect(validarFiltros(soloDobladaEnNassica)).toEqual(soloDobladaEnNassica);
  });
  test.each<[string, unknown]>([
    ["nada", null],
    ["ninguna versión", { ...todo, versiones: [] }],
    ["ningún cine", { ...todo, cines: [] }],
    ["una versión desconocida", { ...todo, versiones: ["VOSE", "VO"] }],
    ["un cine desconocido", { ...todo, cines: ["nassica", "otro"] }],
  ])("rechaza %s", (_, valor) => {
    expect(validarFiltros(valor)).toBeNull();
  });
});

test("la disponibilidad cuenta solo lo que cumple los dos filtros a la vez", () => {
  const pelicula: PeliculaVista = {
    id: "F1", titulo: "", director: "", duracionMin: 90,
    proyecciones: [
      { version: "DOBLADA", cineId: "nassica" },
      { version: "VOSE", cineId: "nassica" },
      { version: "VOSE", cineId: "manoteras" },
    ],
  };
  expect(disponibilidad(pelicula, todo)).toEqual({ versiones: ["VOSE", "DOBLADA"], cines: 2 });
  expect(disponibilidad(pelicula, FILTROS_POR_DEFECTO)).toEqual({ versiones: ["VOSE"], cines: 2 });
  expect(disponibilidad(pelicula, { versiones: ["DOBLADA"], cines: ["manoteras"] })).toEqual({ versiones: [], cines: 0 });
});

test("filtra los pases y quita los días y cines que quedan vacíos", () => {
  const pase = (id: string, version: "VOSE" | "DOBLADA") => ({ id, hora: "18:00", version, formato: "" });
  const dias: DiaDePases[] = [
    {
      fecha: "2027-01-08",
      cines: [
        { id: "manoteras", nombre: "Manoteras", pases: [pase("a", "DOBLADA")] },
        { id: "nassica", nombre: "Nassica", pases: [pase("b", "VOSE"), pase("c", "DOBLADA")] },
      ],
    },
    { fecha: "2027-01-09", cines: [{ id: "nassica", nombre: "Nassica", pases: [pase("d", "VOSE")] }] },
  ];
  expect(filtrarDias(dias, todo)).toEqual(dias);
  expect(filtrarDias(dias, soloDobladaEnNassica)).toEqual([
    { fecha: "2027-01-08", cines: [{ id: "nassica", nombre: "Nassica", pases: [pase("c", "DOBLADA")] }] },
  ]);
});
