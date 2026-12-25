import { describe, expect, test } from "vitest";
import { finDePelicula, horaLibre, inicioMinimoSiguiente, sePuedeEncadenar } from "./tiempos";
import type { Pase, Perfil } from "./tipos";

/** "18:00" → minutos. Las horas a partir de 24 son del día siguiente: "24:30" son las 00:30. */
function hora(texto: string): number {
  const [h, m] = texto.split(":").map(Number);
  return h! * 60 + m!;
}

function pase(inicio: string, cineId = "manoteras", duracion = 120): Pase {
  return { id: `${cineId}-${inicio}`, peliculaId: `P-${inicio}`, cineId, inicio: hora(inicio), duracion };
}

const PERFILES: Perfil[] = ["arriesgado", "relajado", "muy-relajado"];

// Ejemplo de los requisitos: película de 120 min anunciada a las 18:00.
const anterior = pase("18:00");

test("la película acaba a las 20:13 y quedas libre a las 20:18", () => {
  expect(finDePelicula(anterior)).toBe(hora("20:13"));
  expect(horaLibre(anterior)).toBe(hora("20:18"));
});

describe("mismo cine", () => {
  test.each<[Perfil, string, string]>([
    ["arriesgado", "20:13", "20:12"],
    ["relajado", "20:18", "20:17"],
    ["muy-relajado", "20:38", "20:37"],
  ])("perfil %s: %s es válido y %s no", (perfil, valida, invalida) => {
    expect(inicioMinimoSiguiente(anterior, "manoteras", perfil)).toBe(hora(valida));
    expect(sePuedeEncadenar(anterior, pase(valida), perfil)).toBe(true);
    expect(sePuedeEncadenar(anterior, pase(invalida), perfil)).toBe(false);
  });
});

describe("cambio de cine", () => {
  test.each(PERFILES)("perfil %s: 22:13 es válido y 22:12 no", (perfil) => {
    expect(sePuedeEncadenar(anterior, pase("22:13", "nassica"), perfil)).toBe(true);
    expect(sePuedeEncadenar(anterior, pase("22:12", "nassica"), perfil)).toBe(false);
  });
});

test("funciona al pasar de medianoche", () => {
  const tarde = pase("22:15");
  expect(finDePelicula(tarde)).toBe(hora("24:28"));
  expect(sePuedeEncadenar(tarde, pase("24:33"), "relajado")).toBe(true);
  expect(sePuedeEncadenar(tarde, pase("24:32"), "relajado")).toBe(false);
});

test("un pase anterior no se puede encadenar después", () => {
  expect(sePuedeEncadenar(anterior, pase("16:00"), "arriesgado")).toBe(false);
});
