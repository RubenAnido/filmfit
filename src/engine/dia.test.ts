import { describe, expect, test } from "vitest";
import { hueco, pase } from "./ayudas-prueba";
import { comprobarDia } from "./dia";
import { MINUTOS_POR_DIA } from "./huecos";
import { REGLAS_POR_DEFECTO, type Reglas } from "./tipos";

const SIN_PAUSAS: Reglas = { ...REGLAS_POR_DEFECTO, pausas: [] };

test("un día sin pases es válido", () => {
  expect(comprobarDia([], [hueco("16:00", "24:00")], REGLAS_POR_DEFECTO)).toEqual([]);
});

test("todos los pases deben caber en algún hueco del día", () => {
  const huecos = [hueco("10:00", "13:00"), hueco("18:00", "22:00")];
  expect(comprobarDia([pase("10:30"), pase("18:00")], huecos, SIN_PAUSAS)).toEqual([]);
  // Empieza en un hueco y acaba fuera de él.
  expect(comprobarDia([pase("11:30"), pase("18:00")], huecos, SIN_PAUSAS)).toEqual(["fuera-de-hueco"]);
});

test("una película no se repite, aunque sea en otro pase", () => {
  const primero = pase("16:00");
  const otra = pase("18:30");
  const misma = { ...otra, peliculaId: primero.peliculaId };
  const huecos = [hueco("16:00", "24:00")];
  expect(comprobarDia([primero, otra], huecos, SIN_PAUSAS)).toEqual([]);
  expect(comprobarDia([primero, misma], huecos, SIN_PAUSAS)).toEqual(["repetida"]);
});

test("el máximo diario se puede configurar", () => {
  const huecos = [hueco("10:00", "24:00")];
  const tres = [pase("10:00"), pase("13:00"), pase("16:00")];
  const cuatro = [...tres, pase("19:00")];
  expect(comprobarDia(tres, huecos, SIN_PAUSAS)).toEqual([]);
  expect(comprobarDia(cuatro, huecos, SIN_PAUSAS)).toEqual(["maximo-diario"]);
  expect(comprobarDia(cuatro, huecos, { ...SIN_PAUSAS, maximoPorDia: 4 })).toEqual([]);
});

test("respeta el margen entre pases, vengan en el orden que vengan", () => {
  const huecos = [hueco("16:00", "24:00")];
  expect(comprobarDia([pase("20:18"), pase("18:00")], huecos, SIN_PAUSAS)).toEqual([]);
  expect(comprobarDia([pase("20:17"), pase("18:00")], huecos, SIN_PAUSAS)).toEqual(["sin-margen"]);
});

test("el margen y el máximo también se aplican entre huecos distintos", () => {
  const huecos = [hueco("16:00", "20:15"), hueco("20:15", "25:00")];
  expect(comprobarDia([pase("18:00"), pase("22:13", "nassica")], huecos, SIN_PAUSAS)).toEqual([]);
  expect(comprobarDia([pase("18:00"), pase("22:12", "nassica")], huecos, SIN_PAUSAS)).toEqual(["sin-margen"]);
  const reglas = { ...SIN_PAUSAS, maximoPorDia: 1 };
  expect(comprobarDia([pase("18:00"), pase("20:18")], huecos, reglas)).toEqual(["maximo-diario"]);
});

test("un pase de madrugada cuenta para el máximo del día en que empieza el hueco", () => {
  const huecos = [hueco("19:00", "27:00")];
  const pases = [pase("19:00"), pase("21:30"), pase("24:30")];
  expect(comprobarDia(pases, huecos, SIN_PAUSAS)).toEqual([]);
  expect(comprobarDia(pases, huecos, { ...SIN_PAUSAS, maximoPorDia: 2 })).toEqual(["maximo-diario"]);
});

describe("pausas", () => {
  const tarde = [hueco("17:00", "25:00")];

  test.each([
    ["20:18", []], // acaba a las 22:31: se cena después
    ["21:00", ["sin-cena"]], // 30 min libres en la franja
    ["21:14", ["sin-cena"]],
    ["21:15", []], // 45 min justos
  ])("cena: 18:00 y %s → %j", (segundo, esperado) => {
    expect(comprobarDia([pase("18:00"), pase(segundo)], tarde, REGLAS_POR_DEFECTO)).toEqual(esperado);
  });

  test("comida: los 45 min cuentan desde el fin de la película", () => {
    const huecos = [hueco("12:00", "18:00")];
    const primera = pase("12:00", "manoteras", 90); // acaba a las 13:43
    expect(comprobarDia([primera, pase("14:28")], huecos, REGLAS_POR_DEFECTO)).toEqual([]);
    expect(comprobarDia([primera, pase("14:27")], huecos, REGLAS_POR_DEFECTO)).toEqual(["sin-comida"]);
  });

  test("una sola película no exige pausa", () => {
    expect(comprobarDia([pase("20:45", "manoteras", 150)], tarde, REGLAS_POR_DEFECTO)).toEqual([]);
  });

  test("puede coincidir con el cambio de cine", () => {
    const pases = [pase("18:00"), pase("22:13", "nassica")];
    expect(comprobarDia(pases, tarde, REGLAS_POR_DEFECTO)).toEqual([]);
  });

  test("los 45 min deben ser seguidos", () => {
    // Libre de 20:30 a 21:00 y de 22:13 a 22:40: 57 min en total, pero en dos trozos.
    const pases = [pase("18:00"), pase("21:00", "manoteras", 60), pase("22:40", "manoteras", 60)];
    expect(comprobarDia(pases, tarde, REGLAS_POR_DEFECTO)).toEqual(["sin-cena"]);
  });

  test("no se exige si ningún hueco cubre toda la franja", () => {
    const huecos = [hueco("17:00", "20:45"), hueco("20:50", "25:00")];
    expect(comprobarDia([pase("18:00"), pase("21:00")], huecos, REGLAS_POR_DEFECTO)).toEqual([]);
  });

  test("no se exige si está desactivada", () => {
    expect(comprobarDia([pase("18:00"), pase("21:00")], tarde, SIN_PAUSAS)).toEqual([]);
  });

  test("la franja se calcula en el día del hueco, no solo en el primero", () => {
    const alDiaSiguiente = <T extends { inicio: number }>(x: T): T => ({ ...x, inicio: x.inicio + MINUTOS_POR_DIA });
    const huecos = tarde.map((h) => ({ ...alDiaSiguiente(h), fin: h.fin + MINUTOS_POR_DIA }));
    const pases = [pase("18:00"), pase("21:00")].map(alDiaSiguiente);
    expect(comprobarDia(pases, huecos, REGLAS_POR_DEFECTO)).toEqual(["sin-cena"]);
  });
});
