import { expect, test } from "vitest";
import { cargarCartelera } from "@/data/cartelera";
import { ahoraEnMadrid, aMinutos, deMinutos } from "@/data/fechas";
import { moverAlProximoFinDeSemana, soloPendientes } from "./pendientes";

const minutos = (texto: string) => aMinutos(...(texto.split(" ") as [string, string]))!;

test.each([
  ["invierno", "2027-01-08T12:10:59Z", "2027-01-08 13:10"],
  ["verano", "2027-07-08T12:10:00Z", "2027-07-08 14:10"],
  ["ya es mañana en Madrid", "2027-01-08T23:30:00Z", "2027-01-09 00:30"],
  ["justo antes de adelantar el reloj", "2027-03-28T00:59:00Z", "2027-03-28 01:59"],
  ["justo después de adelantarlo", "2027-03-28T01:00:00Z", "2027-03-28 03:00"],
])("hora de Madrid: %s", (_, instante, esperada) => {
  const { fecha, hora } = deMinutos(ahoraEnMadrid(new Date(instante)));
  expect(`${fecha} ${hora}`).toBe(esperada);
});

test("un pase se ofrece hasta su hora anunciada, y la película mientras le quede alguno", () => {
  const { cartelera } = cargarCartelera();
  const [pase] = cartelera.pases;
  const dos = {
    peliculas: [{ ...cartelera.peliculas[0]!, id: "A" }, { ...cartelera.peliculas[0]!, id: "B" }],
    pases: [
      { ...pase!, id: "1", peliculaId: "A", inicio: 100 },
      { ...pase!, id: "2", peliculaId: "B", inicio: 100 },
      { ...pase!, id: "3", peliculaId: "B", inicio: 200 },
    ],
  };
  const quedan = (ahora: number) => {
    const { peliculas, pases } = soloPendientes(dos, ahora);
    return [peliculas.map(({ id }) => id).join(""), pases.map(({ id }) => id).join("")];
  };
  expect(quedan(99)).toEqual(["AB", "123"]);
  expect(quedan(100)).toEqual(["B", "3"]);
  expect(quedan(200)).toEqual(["", ""]);
});

test("la demo es siempre el próximo fin de semana entero, con las mismas horas", () => {
  const { cartelera } = cargarCartelera();
  const primero = (pases: typeof cartelera.pases) => Math.min(...pases.map(({ inicio }) => inicio));
  const original = deMinutos(primero(cartelera.pases));
  // Dos semanas, hora a hora: antes, durante y después del fin de semana original.
  for (let ahora = minutos("2027-01-04 00:00"); ahora < minutos("2027-01-18 00:00"); ahora += 60) {
    const movida = moverAlProximoFinDeSemana(cartelera, ahora);
    const inicio = primero(movida.pases);
    expect(inicio).toBeGreaterThan(ahora);
    expect(inicio - ahora).toBeLessThanOrEqual(7 * 24 * 60);
    expect(deMinutos(inicio).hora).toBe(original.hora);
    expect(new Date(deMinutos(inicio).fecha).getUTCDay()).toBe(5); // viernes
    expect(movida.pases.map(({ id }) => id)).toEqual(cartelera.pases.map(({ id }) => id));
  }
  const enVerano = moverAlProximoFinDeSemana(cartelera, minutos("2027-07-07 12:00"));
  expect(deMinutos(primero(enVerano.pases))).toEqual({ fecha: "2027-07-09", hora: original.hora });
});
