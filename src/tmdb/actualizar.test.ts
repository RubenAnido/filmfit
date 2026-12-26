import { describe, expect, test, vi } from "vitest";
import type { IdiomaGuardado } from "@/data/idiomas";
import { consultar, elegirAMano, hayQueConsultar, olvidarCaducadas } from "./actualizar";
import type { FichaTmdb } from "./emparejar";
import { leerNumero, verFichas } from "./fichas";

const HOY = "2027-01-10";
const pelicula = (id: string, titulo: string) => ({ id, titulo, director: "Ana Ejemplo", fechaEstreno: "" });
const FARO = pelicula("F1", "El faro");
const detalles = (titulo: string) => ({
  titulo, argumento: "Un farero.", estreno: "2026-01-02", estrenoEnEspana: "2026-02-03", generos: ["Drama"],
});
const guardado = (cambios: Partial<IdiomaGuardado> = {}): IdiomaGuardado => ({
  titulo: "El faro", idioma: "es", tmdbId: 1, paises: ["US"], cartel: "/a.jpg", manual: false, consultado: "2027-01-01",
  detalles: detalles("El faro"), ...cambios,
});
const SIN_FICHA = { idioma: null, tmdbId: null, paises: [], cartel: null, detalles: null };

function cliente(fichas: FichaTmdb[]) {
  return {
    buscar: vi.fn(async (titulo: string) => fichas.filter((f) => f.titulo === titulo).map((f) => f.id)),
    ficha: vi.fn(async (id: number) => fichas.find((f) => f.id === id) ?? null),
  };
}
const ficha = (id: number, titulo: string, director = "Ana Ejemplo", idioma = "en"): FichaTmdb => ({
  ...detalles(titulo), id, tituloOriginal: titulo, idioma, paises: ["US"], directores: [director], cartel: "/a.jpg",
});

describe("qué se consulta", () => {
  test.each<[string, IdiomaGuardado | undefined, boolean]>([
    ["nueva", undefined, true],
    ["reciente", guardado(), false],
    ["dudosa de otro día", guardado(SIN_FICHA), true],
    ["dudosa de hoy", guardado({ ...SIN_FICHA, consultado: HOY }), false],
    ["caducada", guardado({ consultado: "2026-08-01" }), true],
    ["con fecha dañada", guardado({ consultado: "ayer" }), true],
    ["con otro título", guardado({ titulo: "Otra" }), true],
    ["de antes de guardar los carteles", guardado({ cartel: undefined }), true],
    ["de antes de guardar los países", guardado({ paises: undefined }), true],
    ["de antes de guardar los detalles", guardado({ detalles: undefined }), true],
    ["sin país en TMDB", guardado({ paises: [] }), false],
    ["elegida a mano y caducada", guardado({ manual: true, consultado: "2026-01-01" }), true],
    ["idioma escrito a mano, aunque sea antiguo", guardado({ manual: true, tmdbId: null, consultado: "2020-01-01" }), false],
    ["descartada a mano", guardado({ ...SIN_FICHA, manual: true, consultado: "2020-01-01" }), false],
  ])("%s", (_, previo, esperado) => {
    expect(hayQueConsultar(FARO, previo, HOY)).toBe(esperado);
  });
});

describe("consultar", () => {
  test("con una coincidencia segura guarda sus datos", async () => {
    const r = await consultar(FARO, undefined, cliente([ficha(1, "El faro")]), HOY);
    expect(r).toEqual({ guardado: guardado({ idioma: "en", consultado: HOY }), candidatas: [] });
  });
  test("sin ella, devuelve las candidatas", async () => {
    const otra = ficha(2, "El faro", "Otra Persona");
    const r = await consultar(FARO, undefined, cliente([otra]), HOY);
    expect(r).toEqual({ guardado: guardado({ ...SIN_FICHA, consultado: HOY }), candidatas: [otra] });
  });
  test("si el título completo no aparece, busca sin el subtítulo", async () => {
    const c = cliente([ficha(1, "El faro")]);
    const r = await consultar(pelicula("F1", "El faro: edición especial"), undefined, c, HOY);
    expect(c.buscar.mock.calls.flat()).toEqual(["El faro: edición especial", "El faro"]);
    expect(r.guardado.tmdbId).toBe(1);
  });
  test("la que ya tenía ficha se renueva con el mismo número y sin buscar", async () => {
    const c = cliente([ficha(8, "Otro título", "Otra Persona", "ko")]);
    const r = await consultar(FARO, guardado({ tmdbId: 8, manual: true }), c, HOY);
    expect(c.buscar).not.toHaveBeenCalled();
    expect(r.guardado).toEqual(guardado({ tmdbId: 8, manual: true, idioma: "ko", consultado: HOY, detalles: detalles("") }));
  });
  test.each([
    ["el título en español, aunque el cine use otro", "Rebelión", "Animal Farm", "en", "Rebelión"],
    ["el original, si es el que usa el cine", "EL FARO", "EL FARO", "en", "EL FARO"],
    ["el del cine, si TMDB no lo tiene traducido", "灯台", "灯台", "ja", ""],
    ["el original de una película en español", "La luz", "La luz", "es", "La luz"],
  ])("título que se muestra: %s", async (_, titulo, tituloOriginal, idioma, esperado) => {
    const r = await elegirAMano(FARO, 1, cliente([{ ...ficha(1, titulo), tituloOriginal, idioma }]), HOY);
    expect(r).toMatchObject({ titulo: "El faro", detalles: { titulo: esperado } });
  });
  test("si su ficha ya no existe o el título ha cambiado, se busca de nuevo", async () => {
    const c = cliente([ficha(1, "El faro")]);
    expect((await consultar(FARO, guardado({ tmdbId: 9 }), c, HOY)).guardado.tmdbId).toBe(1);
    expect((await consultar(FARO, guardado({ tmdbId: 9, titulo: "Otra" }), c, HOY)).guardado.tmdbId).toBe(1);
  });
});

describe("elegir a mano", () => {
  test("una ficha, aunque no coincida el director", async () => {
    const r = await elegirAMano(FARO, 8, cliente([ficha(8, "X", "Otra", "fr")]), HOY);
    expect(r).toEqual(guardado({ idioma: "fr", tmdbId: 8, manual: true, consultado: HOY, detalles: detalles("") }));
  });
  test("ninguna: no hace falta TMDB", async () => {
    const c = cliente([]);
    expect(await elegirAMano(FARO, null, c, HOY)).toEqual(guardado({ ...SIN_FICHA, manual: true, consultado: HOY }));
    expect(c.ficha).not.toHaveBeenCalled();
  });
  test("un número que no existe se explica", async () => {
    expect(await elegirAMano(FARO, 12, cliente([]), HOY)).toMatch(/ninguna película con el número 12/);
  });
});

test("lo caducado se olvida solo si ya no está en cartelera", () => {
  const viejo = guardado({ consultado: "2026-01-01" });
  expect(Object.keys(olvidarCaducadas({ F1: viejo, X: guardado(), Y: viejo }, [FARO], HOY))).toEqual(["F1", "X"]);
});

test("estado de cada película, sin mezclar lo guardado con otro título", () => {
  const peliculas = ["Dado", "Copa", "Barco", "Árbol"].map((titulo) => pelicula(titulo, titulo));
  const idiomas = {
    Árbol: guardado({ titulo: "Árbol" }),
    Barco: guardado({ ...SIN_FICHA, titulo: "Barco", manual: true }),
    Copa: guardado({ titulo: "Otra" }),
  };
  const vistas = verFichas({ cartelera: { peliculas, pases: [] }, idiomas }, HOY);
  expect(vistas.map(({ titulo, estado, tmdbId, pendiente }) => [titulo, estado, tmdbId, pendiente])).toEqual([
    ["Árbol", "con-ficha", 1, false],
    ["Barco", "resuelta", null, false],
    ["Copa", "dudosa", null, true],
    ["Dado", "dudosa", null, true],
  ]);
});

test.each([
  ["1234", 1234],
  [" https://www.themoviedb.org/movie/1234-el-faro?language=es-ES ", 1234],
  ["themoviedb", null],
  ["0", null],
  ["https://otro.example/movie/1234", null],
  ["12 34", null],
])("número escrito %j", (texto, numero) => {
  expect(leerNumero(texto)).toBe(numero);
});
