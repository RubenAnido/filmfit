import { describe, expect, test } from "vitest";
import { aMinutos } from "@/data/fechas";
import {
  aHueco,
  cambiarDia,
  diasConPases,
  franjaNueva,
  horaMinima,
  moverTirador,
  seSolapa,
  siguienteFranja,
  type Franja,
} from "./franjas";

const [VIE, SAB, DOM, LUN] = ["2027-01-08", "2027-01-09", "2027-01-10", "2027-01-11"] as const;
const m = (fecha: string, hora: string) => aMinutos(fecha, hora)!;
const h = (hora: number, minutos = 0) => hora * 60 + minutos;
const ANTES = m("2027-01-04", "12:00");
const franja = (fecha: string, desde: number, hasta: number): Franja => ({ fecha, desde: h(desde), hasta: h(hasta) });

describe("días que se ofrecen", () => {
  const dias = (ahora: number, ...pases: [string, string][]) =>
    diasConPases(pases.map(([fecha, hora]) => ({ inicio: m(fecha, hora) })), ahora);

  test("un pase de madrugada es de la noche anterior", () => {
    expect(dias(ANTES, [SAB, "00:15"], [DOM, "18:00"])).toEqual([VIE, DOM]);
  });
  test("pasada la medianoche se sigue ofreciendo la noche en curso", () => {
    expect(dias(m(SAB, "00:10"), [SAB, "00:30"])).toEqual([VIE]);
  });
  test("no se ofrece un día sin tiempo para una franja ni con pases fuera de las horas elegibles", () => {
    expect(dias(m(SAB, "02:05"), [SAB, "02:30"])).toEqual([]);
    expect(dias(ANTES, [SAB, "04:00"])).toEqual([]);
  });
});

describe("franja nueva", () => {
  test("de 11:00 a 01:00", () => {
    expect(aHueco(franjaNueva(VIE, ANTES))).toEqual({ fecha: VIE, inicio: "11:00", fin: "01:00" });
  });
  test.each([
    ["10:20", "11:00", "01:00"],
    ["13:10", "13:15", "01:00"],
    ["13:15", "13:15", "01:00"],
    ["23:50", "00:00", "01:00"],
  ])("si es hoy y son las %s, empieza a las %s", (hora, inicio, fin) => {
    expect(aHueco(franjaNueva(VIE, m(VIE, hora)))).toMatchObject({ inicio, fin });
  });
  test("de madrugada conserva la noche y se envía con su fecha real", () => {
    expect(aHueco(franjaNueva(VIE, m(SAB, "00:40")))).toEqual({ fecha: SAB, inicio: "00:45", fin: "01:45" });
  });
});

describe("añadir", () => {
  const anadir = (franjas: Franja[], dias = [VIE, SAB, DOM] as string[]) => siguienteFranja(franjas, dias, ANTES);

  test("el siguiente día sin franja, siempre desde las 11:00", () => {
    expect(anadir([franja(VIE, 18, 23)])).toEqual(franja(SAB, 11, 25));
    expect(anadir([franja(VIE, 11, 25), franja(DOM, 18, 23)])).toEqual(franja(SAB, 11, 25));
  });
  test("si no quedan días, un rato libre de los elegidos", () => {
    expect(anadir([franja(VIE, 11, 15)], [VIE])).toEqual(franja(VIE, 15, 25));
    expect(anadir([franja(VIE, 16, 25)], [VIE])).toEqual(franja(VIE, 11, 16));
    expect(anadir([franja(VIE, 11, 25)], [VIE])).toBeNull();
  });
  test("respeta los máximos de días y de franjas", () => {
    const tres = [franja(VIE, 11, 25), franja(SAB, 11, 25), franja(DOM, 11, 20)];
    expect(anadir(tres, [VIE, SAB, DOM, LUN])).toEqual(franja(DOM, 20, 25));
    expect(anadir([11, 13, 15, 17, 19, 21].map((desde) => franja(VIE, desde, desde + 1)))).toBeNull();
  });
});

describe("cambiar de día", () => {
  const tarde = franja(SAB, 18, 23);
  test("conserva las horas si puede", () => {
    expect(cambiarDia(tarde, DOM, [], ANTES)).toEqual(franja(DOM, 18, 23));
  });
  test("si choca con otra franja, usa el rato libre de ese día", () => {
    expect(cambiarDia(tarde, VIE, [franja(VIE, 11, 20)], ANTES)).toEqual(franja(VIE, 20, 25));
    // Sin sitio se deja como estaba, y la pantalla avisa.
    expect(cambiarDia(tarde, VIE, [franja(VIE, 11, 25)], ANTES)).toEqual(franja(VIE, 18, 23));
  });
  test("si es hoy, no empieza antes de ahora", () => {
    expect(cambiarDia(tarde, VIE, [], m(VIE, "19:50"))).toEqual(franja(VIE, 20, 23));
    expect(cambiarDia(tarde, VIE, [], m(VIE, "22:50"))).toEqual(franja(VIE, 23, 24));
  });
});

test("los tiradores no se cruzan ni salen de los límites", () => {
  const f = franja(VIE, 18, 23);
  const ahora = m(VIE, "13:10");
  expect(moverTirador(f, "desde", h(10), ahora).desde).toBe(h(13, 15));
  expect(moverTirador(f, "desde", h(26), ahora).desde).toBe(h(22));
  expect(moverTirador(f, "hasta", h(10), ahora).hasta).toBe(h(19));
  expect(moverTirador(f, "hasta", h(30), ahora).hasta).toBe(h(27));
  expect(horaMinima(SAB, ahora)).toBe(h(10));
});

test("dos franjas pueden tocarse, pero no solaparse", () => {
  expect(seSolapa(franja(VIE, 18, 23), [franja(VIE, 11, 18), franja(SAB, 18, 23)])).toBe(false);
  expect(seSolapa(franja(VIE, 17, 23), [franja(VIE, 11, 18)])).toBe(true);
});
