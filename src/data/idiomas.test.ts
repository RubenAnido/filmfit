import { expect, test } from "vitest";
import { escribirIdiomas, leerIdiomas, type IdiomaGuardado } from "./idiomas";

const guardado: IdiomaGuardado = { titulo: "A", idioma: "es", tmdbId: 7, manual: false, consultado: "2027-01-01" };

test("lo guardado se recupera igual", () => {
  const idiomas = { F1: guardado, F2: { ...guardado, idioma: null, tmdbId: null } };
  expect(leerIdiomas(escribirIdiomas(idiomas))).toEqual(idiomas);
});

test.each([
  ["texto dañado", "{"],
  ["otra versión", JSON.stringify({ version: 2, peliculas: {} })],
  ["sin películas", JSON.stringify({ version: 1 })],
  ["un idioma incorrecto", JSON.stringify({ version: 1, peliculas: { F1: { ...guardado, idioma: "español" } } })],
])("rechaza %s, sin aprovechar una parte", (_, texto) => {
  expect(leerIdiomas(texto)).toBeNull();
});
