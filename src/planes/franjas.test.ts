import { describe, expect, test } from "vitest";
import { aMinutos } from "@/data/fechas";
import {
  aHueco,
  diasALaVista,
  diasConPases,
  empujarFranja,
  franjaCompleta,
  franjaNueva,
  horaMinima,
  moverExtremo,
  moverFranja,
  otraFranja,
  PASO,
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
  const otra = (...delDia: Franja[]) => otraFranja(VIE, delDia, ANTES);

  test("otra franja del día va al mayor rato libre, de tres horas como mucho", () => {
    expect(otra(franja(VIE, 18, 25))).toEqual(franja(VIE, 10, 13));
    expect(otra(franja(VIE, 12, 18))).toEqual(franja(VIE, 18, 21));
    expect(otra(franja(VIE, 12, 25))).toEqual(franja(VIE, 10, 12));
  });
  test("si no queda una hora seguida, ninguna", () => {
    expect(otra(franja(VIE, 10, 18), franja(VIE, 18.5, 26.5))).toBeNull();
  });
  test("no usa las horas que ya han pasado", () => {
    expect(otraFranja(VIE, [franja(VIE, 20, 27)], m(VIE, "18:10"))).toEqual(franja(VIE, 18.25, 20));
    expect(otraFranja(VIE, [franja(VIE, 20, 27)], m(VIE, "19:10"))).toBeNull();
  });
  test("un día aparte empieza con todas las horas", () => {
    expect(aHueco(franjaCompleta(LUN, ANTES))).toEqual({ fecha: LUN, inicio: "10:00", fin: "03:00" });
  });
});

describe("mover la franja entera", () => {
  const noche = franja(VIE, 18, 25);
  const mover = (desde: number, f = franja(VIE, 11, 15), otras = [noche]) => moverFranja(f, h(desde), otras, ANTES);

  test("conserva la duración y no sale de los límites", () => {
    expect(mover(12.1)).toEqual(franja(VIE, 12, 16));
    expect(mover(2)).toEqual(franja(VIE, 10, 14));
    expect(mover(40, franja(VIE, 11, 15), [])).toEqual(franja(VIE, 23, 27));
  });
  test("se detiene en la otra y, más allá, la salta; si no cabe, se encoge", () => {
    expect(mover(16)).toEqual(franja(VIE, 14, 18));
    expect(mover(22)).toEqual(franja(VIE, 25, 27));
  });
  test("si es hoy, no empieza antes de ahora", () => {
    expect(moverFranja(noche, h(11), [], m(VIE, "13:10"))).toEqual(franja(VIE, 13.25, 20.25));
  });
  test("con el teclado avanza paso a paso y al chocar salta", () => {
    const empujar = (f: Franja, paso: number) => empujarFranja(f, paso, [noche], ANTES);
    expect(empujar(franja(VIE, 13, 17), PASO)).toEqual(franja(VIE, 13.25, 17.25));
    expect(empujar(franja(VIE, 14, 18), PASO)).toEqual(franja(VIE, 25, 27));
    expect(empujar(franja(VIE, 25, 27), -PASO)).toEqual(franja(VIE, 16, 18));
    expect(empujar(franja(VIE, 10, 14), -PASO)).toEqual(franja(VIE, 10, 14));
  });
});

test("los extremos no se cruzan, no salen de los límites ni saltan otra franja", () => {
  const f = franja(VIE, 18, 23);
  const ahora = m(VIE, "13:10");
  const mover = (extremo: "desde" | "hasta", hora: number, otras: Franja[] = []) => moverExtremo(f, extremo, h(hora), otras, ahora)[extremo];
  expect(mover("desde", 10)).toBe(h(13, 15));
  expect(mover("desde", 26)).toBe(h(22));
  expect(mover("hasta", 10)).toBe(h(19));
  expect(mover("hasta", 30)).toBe(h(27));
  expect(mover("hasta", 20.1)).toBe(h(20));
  const otras = [franja(VIE, 14, 16), franja(VIE, 24, 26)];
  expect(mover("desde", 10, otras)).toBe(h(16));
  expect(mover("hasta", 27, otras)).toBe(h(24));
  expect(horaMinima(SAB, ahora)).toBe(h(10));
});

test("se ven los cuatro primeros días y los que tienen franja", () => {
  const dias = [VIE, SAB, DOM, LUN, "2027-01-12", "2027-01-13"];
  expect(diasALaVista(dias, [])).toEqual(dias.slice(0, 4));
  expect(diasALaVista(dias, [franja("2027-01-13", 11, 20), franja(VIE, 11, 20)])).toEqual([VIE, SAB, DOM, LUN, "2027-01-13"]);
});
