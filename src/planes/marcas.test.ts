import { describe, expect, test } from "vitest";
import { escribirMarcas, leerMarcas, marcasEnCartelera, ponerAlDia, ponerMarca } from "./marcas";

const DIA = 86_400_000;

test("lo guardado se recupera igual", () => {
  const marcas = ponerMarca(ponerMarca({}, "A", "imprescindible", 5), "B", "me-apetece", 6);
  expect(leerMarcas(escribirMarcas(marcas))).toEqual({
    A: { marca: "imprescindible", vista: 5 },
    B: { marca: "me-apetece", vista: 6 },
  });
});

test("una marca se puede cambiar y quitar", () => {
  const marcada = ponerMarca({}, "A", "imprescindible", 0);
  expect(ponerMarca(marcada, "A", "me-apetece", 1)).toEqual({ A: { marca: "me-apetece", vista: 1 } });
  expect(ponerMarca(marcada, "A", null, 1)).toEqual({});
});

test.each([
  ["nada", null],
  ["texto roto", "{roto"],
  ["otro tipo de dato", "[1]"],
  ["otra versión", '{"version":99,"marcas":{"A":{"marca":"imprescindible","vista":1}}}'],
])("ignora lo que no se puede leer: %s", (_, texto) => {
  expect(leerMarcas(texto)).toEqual({});
});

test("conserva las marcas correctas aunque haya otras dañadas", () => {
  const texto = JSON.stringify({
    version: 1,
    marcas: { A: { marca: "imprescindible", vista: 1 }, B: { marca: "otra", vista: 1 }, C: null },
  });
  expect(Object.keys(leerMarcas(texto))).toEqual(["A"]);
});

describe("películas que salen de cartelera", () => {
  const guardadas = ponerMarca(ponerMarca({}, "A", "imprescindible", 0), "B", "me-apetece", 0);

  test("no se muestran ni se planifican, pero se recuerdan por si vuelven", () => {
    const alDia = ponerAlDia(guardadas, new Set(["A"]), 60 * DIA);
    expect(marcasEnCartelera(alDia, new Set(["A"]))).toEqual({ A: "imprescindible" });
    expect(marcasEnCartelera(alDia, new Set(["A", "B"]))).toEqual({ A: "imprescindible", B: "me-apetece" });
  });

  test("se olvidan pasados 60 días", () => {
    expect(Object.keys(ponerAlDia(guardadas, new Set(["A"]), 60 * DIA + 1))).toEqual(["A"]);
  });

  test("el plazo cuenta desde la última vez que estuvo en cartelera", () => {
    const vistaDeNuevo = ponerAlDia(guardadas, new Set(["B"]), 50 * DIA);
    expect(ponerAlDia(vistaDeNuevo, new Set(), 100 * DIA)).toHaveProperty("B");
  });

  test("si no hay cambios, devuelve el mismo objeto", () => {
    expect(ponerAlDia(guardadas, new Set(["A"]), DIA - 1)).toBe(guardadas);
  });
});
