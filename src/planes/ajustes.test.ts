import { expect, test } from "vitest";
import { deMarcadas, deshacer, fijar, idsDe, quitar, type PaseAjustado } from "./ajustes";

const pase = (id: string, peliculaId: string): PaseAjustado => ({
  id, peliculaId, titulo: peliculaId, cine: "Nassica", fecha: "2027-01-08", hora: "18:00",
});
const A1 = pase("a1", "A");
const A2 = pase("a2", "A");
const B1 = pase("b1", "B");

test("fijar otro pase de la misma película sustituye al anterior", () => {
  const ajustes = fijar(fijar(fijar([], A1), B1), A2);
  expect(idsDe(ajustes, "fijado")).toEqual(["b1", "a2"]);
});

test("un pase no puede estar fijado y quitado a la vez", () => {
  const quitado = quitar(fijar([], A1), A1);
  expect([idsDe(quitado, "fijado"), idsDe(quitado, "quitado")]).toEqual([[], ["a1"]]);
  const fijado = fijar(quitado, A1);
  expect([idsDe(fijado, "fijado"), idsDe(fijado, "quitado")]).toEqual([["a1"], []]);
});

test("al fijar un pase se conservan los quitados de la misma película", () => {
  expect(idsDe(fijar(quitar([], A1), A2), "quitado")).toEqual(["a1"]);
});

test("se puede deshacer un ajuste", () => {
  expect(deshacer(fijar(quitar([], A1), B1), "a1").map((a) => a.pase.id)).toEqual(["b1"]);
});

test("se descartan los ajustes de las películas sin marcar", () => {
  expect(deMarcadas(fijar(fijar([], A1), B1), { B: "me-apetece" }).map((a) => a.pase.id)).toEqual(["b1"]);
});
