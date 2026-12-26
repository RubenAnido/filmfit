import { describe, expect, test } from "vitest";
import type { DiaDePases, PeliculaVista } from "./cartelera-vista";
import {
  alternar, disponibilidad, escribirFiltros, fechasDe, filtrarDias, FILTROS_POR_DEFECTO, leerFiltros, opcionesDisponibles, validarFiltros,
  type Filtros,
} from "./filtros";
import { VERSIONES } from "./versiones";

const soloDobladaEnNassica: Filtros = { versiones: ["DOBLADA"], cines: ["nassica"] };
const todo: Filtros = { versiones: VERSIONES, cines: FILTROS_POR_DEFECTO.cines };

test("lo guardado se recupera igual", () => {
  expect(leerFiltros(escribirFiltros(soloDobladaEnNassica))).toEqual(soloDobladaEnNassica);
});

test.each([
  ["nada guardado", null],
  ["texto dañado", "{"],
  ["otra versión", JSON.stringify({ version: 4, ...soloDobladaEnNassica })],
  ["listas vacías", JSON.stringify({ version: 3, versiones: [], cines: [] })],
  ["valores desconocidos", JSON.stringify({ version: 3, versiones: ["CASTELLANO"], cines: "nassica" })],
])("con %s se usan los valores por defecto", (_, texto) => {
  expect(leerFiltros(texto)).toEqual(FILTROS_POR_DEFECTO);
});

test("de lo guardado se aprovecha lo conocido", () => {
  const texto = JSON.stringify({ version: 3, versiones: ["DOBLADA", "X"], cines: ["parquesur", "cerrado"] });
  expect(leerFiltros(texto)).toEqual({ versiones: ["DOBLADA"], cines: ["parquesur"] });
});

test("con lo guardado en formatos anteriores se sigue viendo lo mismo", () => {
  const leer = (version: number, versiones: string[]) => leerFiltros(JSON.stringify({ version, versiones, cines: ["nassica"] })).versiones;
  // En el 1, «Castellano» incluía el cine español.
  expect(leer(1, ["VOSE", "CASTELLANO"])).toEqual(["VOSE", "VO", "ESPAÑOLA", "EN_ESPAÑOL", "SIN_MARCA"]);
  expect(leer(2, ["CASTELLANO"])).toEqual(["SIN_MARCA"]);
  expect(leer(2, ["VOSE", "DOBLADA"])).toEqual(["VOSE", "VO", "DOBLADA"]);
  expect(leer(2, ["ESPAÑOLA"])).toEqual(["ESPAÑOLA", "EN_ESPAÑOL"]);
  expect(leer(3, ["VOSE"])).toEqual(["VOSE"]);
});

test("se activa y desactiva cada valor, salvo el último", () => {
  expect(alternar(["VOSE", "DOBLADA"], "ESPAÑOLA", VERSIONES)).toEqual(["VOSE", "ESPAÑOLA", "DOBLADA"]);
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
    ["una versión desconocida", { ...todo, versiones: ["VOSE", "CASTELLANO"] }],
    ["un cine desconocido", { ...todo, cines: ["nassica", "otro"] }],
  ])("rechaza %s", (_, valor) => {
    expect(validarFiltros(valor)).toBeNull();
  });
});

test("la disponibilidad cuenta solo lo que cumple todos los filtros a la vez", () => {
  const pelicula: PeliculaVista = {
    id: "F1", titulo: "", reposicion: false, director: "", duracionMin: 90, paises: "", cartel: null,
    proyecciones: [
      { fecha: "2027-01-09", version: "DOBLADA", cineId: "nassica" },
      { fecha: "2027-01-08", version: "VOSE", cineId: "nassica" },
      { fecha: "2027-01-09", version: "VOSE", cineId: "manoteras" },
    ],
  };
  expect(disponibilidad(pelicula, todo, null)).toEqual({ versiones: ["VOSE", "DOBLADA"], cines: 2 });
  expect(disponibilidad(pelicula, FILTROS_POR_DEFECTO, null)).toEqual({ versiones: ["VOSE"], cines: 2 });
  expect(disponibilidad(pelicula, { versiones: ["DOBLADA"], cines: ["manoteras"] }, null)).toEqual({ versiones: [], cines: 0 });
  // Con fecha, también a la vez: el día 8 no hay doblada, aunque la haya el 9.
  expect(disponibilidad(pelicula, todo, "2027-01-08")).toEqual({ versiones: ["VOSE"], cines: 1 });
  expect(disponibilidad(pelicula, soloDobladaEnNassica, "2027-01-08")).toEqual({ versiones: [], cines: 0 });
  expect(fechasDe([pelicula, pelicula])).toEqual(["2027-01-08", "2027-01-09"]);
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
  expect(filtrarDias(dias, todo, "2027-01-09")).toEqual([dias[1]]);
  expect(filtrarDias(dias, soloDobladaEnNassica)).toEqual([
    { fecha: "2027-01-08", cines: [{ id: "nassica", nombre: "Nassica", pases: [pase("c", "DOBLADA")] }] },
  ]);
});

test("solo se ofrecen los idiomas y cines con pases, en su orden habitual", () => {
  const pelicula = (version: "VOSE" | "DOBLADA", cineId: string) => ({
    id: cineId, titulo: "", reposicion: false, director: "", duracionMin: 1, paises: "", cartel: null, proyecciones: [{ fecha: "2027-01-08", version, cineId }],
  });
  expect(opcionesDisponibles([pelicula("DOBLADA", "nassica"), pelicula("VOSE", "manoteras")])).toEqual({
    versiones: ["VOSE", "DOBLADA"],
    cines: ["manoteras", "nassica"],
  });
  expect(opcionesDisponibles([])).toEqual({ versiones: [], cines: [] });
});
