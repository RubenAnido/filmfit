import { expect, test } from "vitest";
import { calcularEje, esperas, formatearDuracion, horasDelEje, situar } from "./linea-de-tiempo";
import type { DiaVista, PaseVista } from "./tipos";

const dia = (desde: number, hasta: number): DiaVista => ({ fecha: "2027-01-08", huecos: [{ desde, hasta }], pases: [] });
const pase = (cine: string, desde: number, hasta: number): PaseVista => ({
  id: `${cine}-${desde}`, titulo: "", cine, version: "VOSE", peliculaId: "F", fecha: "2027-01-08", inicio: "", fin: "", tramo: { desde, hasta },
});

test("el eje abarca los huecos de todos los días, en horas completas", () => {
  expect(calcularEje([dia(18 * 60 + 15, 23 * 60), dia(17 * 60, 24 * 60 + 30)])).toEqual({ desde: 17 * 60, hasta: 25 * 60 });
});

test("las horas siguen bien pasada la medianoche", () => {
  expect(horasDelEje({ desde: 22 * 60, hasta: 25 * 60 }).map((h) => h.texto)).toEqual(["22", "23", "00", "01"]);
});

test("la anchura es proporcional a la duración", () => {
  const eje = { desde: 1000, hasta: 1400 };
  expect(situar({ desde: 1100, hasta: 1200 }, eje)).toEqual({ left: "25%", width: "25%" });
  expect(situar({ desde: 1200, hasta: 1400 }, eje)).toEqual({ left: "50%", width: "50%" });
});

test("indica la espera entre pases y si hay cambio de cine", () => {
  expect(esperas([pase("A", 0, 100), pase("A", 112, 200), pase("B", 320, 400)])).toEqual([
    { tramo: { desde: 100, hasta: 112 }, texto: "12 min" },
    { tramo: { desde: 200, hasta: 320 }, texto: "2 h · cambio de cine" },
  ]);
  expect(esperas([pase("A", 0, 100)])).toEqual([]);
});

test("formatea duraciones", () => {
  expect([45, 60, 109].map(formatearDuracion)).toEqual(["45 min", "1 h", "1 h 49 min"]);
});
