import { describe, expect, test } from "vitest";
import { coincideDirector, elegirFicha, normalizar, tituloParaBuscar, type FichaTmdb } from "./emparejar";

const pelicula = { id: "F1", titulo: "El faro", director: "Ana Ejemplo", fechaEstreno: "" };
const ficha = (id: number, titulo: string, director: string): FichaTmdb => ({
  id, titulo, tituloOriginal: `Original ${id}`, idioma: "en", paises: ["US"], estreno: "2026-01-01", estrenoEnEspana: "", argumento: "", generos: [], directores: [director], cartel: null,
});

test("normaliza tildes, signos y letras de otros alfabetos latinos", () => {
  expect(normalizar("¡Año  CERO: Łukasz Øst!")).toBe("ano cero lukasz ost");
});

test("quita del título las marcas del cine", () => {
  expect(tituloParaBuscar("El faro (re)")).toBe("El faro");
  expect(tituloParaBuscar("(500) días")).toBe("(500) días");
  expect(tituloParaBuscar("(re)")).toBe("(re)");
});

test.each([
  ["Ana Ejemplo", ["Ana Ejemplo"], true],
  ["ana éjemplo", ["Ejemplo Ana"], true],
  ["Otra Persona, Ana Ejemplo", ["Ana Ejemplo", "Tercera"], true],
  ["Anabel EJ", ["Ej Ana-bel"], true],
  ["Ana Bel Ej", ["Ana-Bel Ej"], true],
  ["Ana Ejemplo", ["Ana Ejemplar"], false],
  ["", [""], false],
])("director %s frente a %j: %s", (deCartelera, deTmdb, esperado) => {
  expect(coincideDirector(deCartelera, deTmdb)).toBe(esperado);
});

describe("elección de la ficha", () => {
  test("con el mismo título, decide el director", () => {
    const candidatas = [ficha(1, "El faro", "Otra Persona"), ficha(2, "El faro", "Ana Ejemplo")];
    expect(elegirFicha(pelicula, candidatas)?.id).toBe(2);
  });
  test("sin coincidencia de director es dudosa, aunque el título sea idéntico", () => {
    expect(elegirFicha(pelicula, [ficha(1, "El faro", "Otra Persona")])).toBeNull();
  });
  test("vale el título original, y entre varias del director gana la del mismo título", () => {
    const candidatas = [ficha(1, "El faro 2", "Ana Ejemplo"), { ...ficha(2, "The X", "Ana Ejemplo"), tituloOriginal: "El Faro" }];
    expect(elegirFicha(pelicula, candidatas)?.id).toBe(2);
  });
  test("con otro título, solo si es la única del director", () => {
    expect(elegirFicha(pelicula, [ficha(1, "Faro, el", "Ana Ejemplo")])?.id).toBe(1);
    expect(elegirFicha(pelicula, [ficha(1, "El faro 2", "Ana Ejemplo"), ficha(2, "El faro 3", "Ana Ejemplo")])).toBeNull();
  });
});
