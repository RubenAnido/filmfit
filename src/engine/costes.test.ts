import { expect, test } from "vitest";
import { calcularPesos, compararMedidas, CRITERIOS, type Medidas, type Pesos } from "./costes";

const MAXIMOS: Medidas = { dias: 2, tiempoMuerto: 3, cines: 2, fin: 3, inicios: 2 };
const NOMBRES = Object.keys(MAXIMOS) as (keyof Medidas)[];

/** Todas las medidas posibles hasta los máximos, incluidos. */
const TODAS = NOMBRES.reduce<Medidas[]>(
  (medidas, nombre) =>
    medidas.flatMap((m) => Array.from({ length: MAXIMOS[nombre] + 1 }, (_, valor) => ({ ...m, [nombre]: valor }))),
  [{ dias: 0, tiempoMuerto: 0, cines: 0, fin: 0, inicios: 0 }],
);

const sumar = (medidas: Medidas, pesos: Medidas) => NOMBRES.reduce((suma, n) => suma + medidas[n] * pesos[n], 0);
const costeDe = (m: Medidas, valor: number, pesos: Pesos) => ({ a: sumar(m, pesos.a) - valor * pesos.valor, b: sumar(m, pesos.b) });

test.each(CRITERIOS)("el coste ordena igual que las medidas: %s", (criterio) => {
  const pesos = calcularPesos(criterio, MAXIMOS, 5);
  const costes = TODAS.map((medidas) => costeDe(medidas, 1, pesos));
  const distintos = TODAS.flatMap((una, i) =>
    TODAS.filter((otra, j) => {
      const orden = costes[i]!.a - costes[j]!.a || costes[i]!.b - costes[j]!.b;
      return Math.sign(orden) !== Math.sign(compararMedidas(una, otra, criterio));
    }),
  );
  expect(distintos).toEqual([]);
});

test.each(CRITERIOS)("un punto más de valor pesa más que las peores medidas: %s", (criterio) => {
  const pesos = calcularPesos(criterio, MAXIMOS, 5);
  const nada: Medidas = { dias: 0, tiempoMuerto: 0, cines: 0, fin: 0, inicios: 0 };
  expect(costeDe(MAXIMOS, 2, pesos).a).toBeLessThan(costeDe(nada, 1, pesos).a);
});

test("avisa si las cifras no caben, en lugar de ordenar mal", () => {
  const enormes: Medidas = { dias: 1e6, tiempoMuerto: 1e6, cines: 1e6, fin: 1e6, inicios: 1e6 };
  expect(() => calcularPesos("mas-compacto", enormes, 1)).toThrow(RangeError);
});
