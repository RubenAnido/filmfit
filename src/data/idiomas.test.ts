import { expect, test } from "vitest";
import { leerHorarios } from "./horarios";
import { distinguirDobladas, escribirIdiomas, leerIdiomas, type IdiomaGuardado } from "./idiomas";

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

test("distingue el cine español del doblado solo cuando se conoce el idioma", () => {
  const lineas = [
    ["F1", "Española", "CASTELLANO"],
    ["F2", "Extranjera", "CASTELLANO"],
    ["F2", "Extranjera", "VOSE"],
    ["F3", "Dudosa", "CASTELLANO"],
    ["F4", "Sin consultar", "CASTELLANO"],
    ["F5", "Con otro título", "CASTELLANO"],
  ].map(([id, titulo, version], i) => `nassica,2027-01-08,1${i}:00,${id},${titulo},,,90,${version},`);
  const cabecera = "cine_id,fecha,hora,pelicula_id,titulo,director,fecha_estreno_es,duracion_min,version,formato";
  const lectura = leerHorarios([cabecera, ...lineas].join("\n"));
  if (!lectura.ok) throw new Error(JSON.stringify(lectura.errores));

  const { pases } = distinguirDobladas(lectura.cartelera, {
    F1: { ...guardado, titulo: "Española" },
    F2: { ...guardado, titulo: "Extranjera", idioma: "en" },
    F3: { ...guardado, titulo: "Dudosa", idioma: null, tmdbId: null },
    F5: { ...guardado, titulo: "Antiguo" },
  });
  expect(pases.map((p) => `${p.peliculaId} ${p.version}`)).toEqual([
    "F1 ESPAÑOLA", "F2 DOBLADA", "F2 VOSE", "F3 CASTELLANO", "F4 CASTELLANO", "F5 CASTELLANO",
  ]);
});
