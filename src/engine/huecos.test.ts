import { expect, test } from "vitest";
import { hora, hueco, pase } from "./ayudas-prueba";
import { agruparHuecosPorDia, cabeEnHueco, comprobarHuecos } from "./huecos";

test("el pase debe anunciarse dentro del hueco", () => {
  expect(cabeEnHueco(pase("18:00"), hueco("18:00", "23:00"))).toBe(true);
  expect(cabeEnHueco(pase("17:59"), hueco("18:00", "23:00"))).toBe(false);
});

test("la película puede acabar justo al final del hueco, pero no después", () => {
  expect(cabeEnHueco(pase("18:00"), hueco("17:00", "20:13"))).toBe(true);
  expect(cabeEnHueco(pase("18:00"), hueco("17:00", "20:12"))).toBe(false);
});

test("los huecos pueden tocarse, pero no solaparse, en cualquier orden", () => {
  expect(comprobarHuecos([hueco("20:00", "23:00"), hueco("16:00", "20:00")])).toBeNull();
  expect(comprobarHuecos([hueco("19:59", "23:00"), hueco("16:00", "20:00")])).toBe("solapados");
});

test("el fin del hueco debe ser posterior al inicio", () => {
  expect(comprobarHuecos([hueco("18:00", "18:00")])).toBe("fin-no-posterior");
});

test("un hueco que pasa de medianoche cuenta en el día en que empieza", () => {
  const viernes = hueco("22:00", "26:00");
  const sabado = hueco("40:00", "46:00"); // 16:00-22:00 del día siguiente
  expect([...agruparHuecosPorDia([viernes, sabado])]).toEqual([
    [0, [viernes]],
    [1, [sabado]],
  ]);
  expect(hora("24:00")).toBe(1440);
});
