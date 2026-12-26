import { describe, expect, test, vi } from "vitest";
import type { IdiomaGuardado } from "@/data/idiomas";
import { actualizarIdiomas, corregir } from "./actualizar";
import type { FichaTmdb } from "./emparejar";

const HOY = "2027-01-10";
const pelicula = (id: string, titulo: string) => ({ id, titulo, director: "Ana Ejemplo", fechaEstreno: "" });
const FARO = pelicula("F1", "El faro");
const guardado = (cambios: Partial<IdiomaGuardado> = {}): IdiomaGuardado => ({
  titulo: "El faro", idioma: "es", tmdbId: 1, manual: false, consultado: "2027-01-01", ...cambios,
});

function cliente(fichas: FichaTmdb[]) {
  return {
    buscar: vi.fn(async (titulo: string) => fichas.filter((f) => f.titulo === titulo).map((f) => f.id)),
    ficha: vi.fn(async (id: number) => fichas.find((f) => f.id === id) ?? null),
  };
}
const ficha = (id: number, titulo: string, director = "Ana Ejemplo", idioma = "en"): FichaTmdb => ({
  id, titulo, tituloOriginal: titulo, idioma, estreno: "", directores: [director],
});

test("consulta las que faltan y separa las dudosas con sus candidatas", async () => {
  const tren = pelicula("F2", "El tren");
  const otra = ficha(2, "El tren", "Otra Persona");
  const r = await actualizarIdiomas([FARO, tren], {}, cliente([ficha(1, "El faro"), otra]), HOY);
  expect(r.idiomas).toEqual({
    F1: guardado({ idioma: "en", consultado: HOY }),
    F2: guardado({ titulo: "El tren", idioma: null, tmdbId: null, consultado: HOY }),
  });
  expect(r.nuevas.map((n) => n.pelicula.id)).toEqual(["F1"]);
  expect(r.dudosas).toEqual([{ pelicula: tren, candidatas: [otra] }]);
});

test("si el título completo no aparece, busca sin el subtítulo", async () => {
  const c = cliente([ficha(1, "El faro")]);
  const r = await actualizarIdiomas([pelicula("F1", "El faro: edición especial")], {}, c, HOY);
  expect(c.buscar.mock.calls.flat()).toEqual(["El faro: edición especial", "El faro"]);
  expect(r.idiomas.F1!.tmdbId).toBe(1);
});

describe("qué se vuelve a consultar", () => {
  test.each<[string, IdiomaGuardado, boolean]>([
    ["reciente", guardado(), false],
    ["dudosa", guardado({ idioma: null, tmdbId: null }), true],
    ["caducada", guardado({ consultado: "2026-08-01" }), true],
    ["con fecha dañada", guardado({ consultado: "ayer" }), true],
    ["con otro título", guardado({ titulo: "Otra" }), true],
    ["idioma escrito a mano, aunque sea antiguo", guardado({ manual: true, tmdbId: null, consultado: "2020-01-01" }), false],
  ])("%s", async (_, previo, seConsulta) => {
    const c = cliente([ficha(1, "El faro")]);
    const { idiomas } = await actualizarIdiomas([FARO], { F1: previo }, c, HOY);
    expect(c.buscar.mock.calls.length > 0).toBe(seConsulta);
    if (!seConsulta) expect(idiomas).toEqual({ F1: previo });
  });

  test("la elegida a mano, al caducar, se renueva con el mismo número y sin buscar", async () => {
    const c = cliente([ficha(8, "Otro título", "Otra Persona", "ko")]);
    const previo = guardado({ tmdbId: 8, manual: true, consultado: "2026-01-01" });
    const { idiomas } = await actualizarIdiomas([FARO], { F1: previo }, c, HOY);
    expect(c.buscar).not.toHaveBeenCalled();
    expect(idiomas.F1).toEqual(guardado({ tmdbId: 8, manual: true, idioma: "ko", consultado: HOY }));
  });

  test("lo que ya no está en cartelera se olvida solo al caducar", async () => {
    const previos = { X: guardado(), Y: guardado({ consultado: "2026-01-01" }) };
    const { idiomas } = await actualizarIdiomas([], previos, cliente([]), HOY);
    expect(Object.keys(idiomas)).toEqual(["X"]);
  });
});

describe("correcciones a mano", () => {
  test("con el idioma no hace falta TMDB", async () => {
    const r = await corregir(FARO, "ko", {}, () => { throw new Error("no debe usarse"); }, HOY);
    expect(r).toMatchObject({ idiomas: { F1: guardado({ idioma: "ko", tmdbId: null, manual: true, consultado: HOY }) } });
  });
  test("con el número, toma el idioma de TMDB", async () => {
    const r = await corregir(FARO, "8", {}, () => cliente([ficha(8, "X", "Otra", "fr")]), HOY);
    expect(r).toMatchObject({ idiomas: { F1: { idioma: "fr", tmdbId: 8, manual: true } } });
  });
  test.each([["12", "ninguna película"], ["español", "no es un número"], ["0", "no es un número"]])("rechaza %s", async (valor, error) => {
    expect(await corregir(FARO, valor, {}, () => cliente([]), HOY)).toEqual({ error: expect.stringContaining(error) });
  });
});
