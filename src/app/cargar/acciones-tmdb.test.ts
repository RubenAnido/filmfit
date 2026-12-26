import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { carteleraDeLaPagina } from "@/acceso/cartelera-permitida";
import { cargarHorarios, compartirHorarios } from "./acciones";
import { buscarFichas, elegirFicha, pedirCandidatas } from "./acciones-tmdb";

let recibidas = new Headers();
vi.mock("next/headers", () => ({ headers: async () => recibidas }));

const CABECERA = "cine_id,fecha,hora,pelicula_id,titulo,director,fecha_estreno_es,duracion_min,version,formato";
const linea = (id: string, titulo: string) => `nassica,2027-01-08,18:00,${id},${titulo},Ana,,120,,`;
const CLAVE = "clave.larga.inventada";
let almacen: string;
/** Se ejecuta en cada petición a TMDB. */
let alPedir: () => unknown;
const pedir = vi.fn(async (direccion: string | URL | Request) => {
  await alPedir();
  const url = new URL(String(direccion));
  const titulos: Record<string, number> = { Faro: 1, Tren: 2 };
  if (url.pathname.endsWith("/search/movie")) {
    const id = titulos[url.searchParams.get("query")!];
    return Response.json({ results: id ? [{ id }] : [] });
  }
  const id = Number(url.pathname.split("/").at(-1));
  if (id > 2) return new Response("", { status: 404 });
  const crew = [{ job: "Director", name: id === 1 ? "Ana" : "Otra" }];
  return Response.json({ title: id === 1 ? "Faro" : "Tren", original_language: "en", origin_country: ["US"], poster_path: "/x.jpg", credits: { crew } });
});

const cargar = () => {
  const datos = new FormData();
  datos.set("horarios", new File([[CABECERA, linea("F1", "Faro"), linea("F2", "Tren")].join("\n")], "h.csv"));
  return cargarHorarios(datos);
};
const guardado = () => readFileSync(join(almacen, "cartelera.json"), "utf8");
const versiones = async () => (await carteleraDeLaPagina()).cartelera.pases.map(({ version }) => version);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-07T12:00:00Z") });
  vi.stubGlobal("fetch", pedir);
  almacen = mkdtempSync(join(tmpdir(), "filmfit-"));
  vi.stubEnv("FILMFIT_ALMACEN", almacen);
  vi.stubEnv("FILMFIT_PROPIETARIO", "123");
  vi.stubEnv("TMDB_CLAVE", CLAVE);
  recibidas = new Headers({ "X-MS-CLIENT-PRINCIPAL-ID": "123", "X-MS-CLIENT-PRINCIPAL-IDP": "github" });
  alPedir = () => {};
  pedir.mockClear();
  await cargar();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("busca, guarda lo seguro y deja elegir lo dudoso; al volver a cargar se conserva", async () => {
  expect(await cargar()).toMatchObject({ ok: true, fichas: [{ id: "F1", pendiente: true }, { id: "F2", pendiente: true }] });
  const resultado = await buscarFichas(["F1", "F2"]);
  expect(resultado).toMatchObject({
    ok: true,
    fichas: [{ id: "F1", estado: "con-ficha", pendiente: false }, { id: "F2", estado: "dudosa", pendiente: false }],
    candidatas: { F2: [{ id: 2, directores: ["Otra"] }] },
  });
  expect(await versiones()).toEqual(["DOBLADA", "SIN_MARCA"]);

  expect(await elegirFicha("F2", 2)).toMatchObject({ ok: true, fichas: [{}, { estado: "con-ficha", tmdbId: 2 }] });
  expect(await versiones()).toEqual(["DOBLADA", "DOBLADA"]);
  expect(await cargar()).toMatchObject({ ok: true, fichas: [{ pendiente: false }, { pendiente: false, tmdbId: 2 }] });

  expect(await elegirFicha("F1", null)).toMatchObject({ ok: true, fichas: [{ estado: "resuelta", tmdbId: null }, {}] });
  expect(await versiones()).toEqual(["SIN_MARCA", "DOBLADA"]);
  expect(await pedirCandidatas("F1")).toMatchObject({ ok: true, candidatas: [{ id: 1 }] });
});

test("lo que cambia mientras se busca no se pierde", async () => {
  let compartido = false;
  alPedir = async () => {
    if (compartido) return;
    compartido = true;
    await compartirHorarios(true);
  };
  await buscarFichas(["F1"]);
  expect(await carteleraDeLaPagina()).toMatchObject({ publico: true, usaTmdb: true });
});

test("si TMDB falla se explica, sin la clave, y no cambia nada", async () => {
  const antes = guardado();
  alPedir = () => {
    throw new Error(CLAVE);
  };
  const resultado = await buscarFichas(["F1", "F2"]);
  expect(resultado).toEqual({ ok: false, mensaje: expect.stringMatching(/No se puede conectar con TMDB/) });
  expect(guardado()).toBe(antes);
});

test("sin permiso no se consulta ni se cambia nada", async () => {
  const antes = guardado();
  for (const quien of [new Headers(), new Headers({ "X-MS-CLIENT-PRINCIPAL-ID": "456", "X-MS-CLIENT-PRINCIPAL-IDP": "github" })]) {
    recibidas = quien;
    for (const accion of [() => buscarFichas(["F1"]), () => pedirCandidatas("F1"), () => elegirFicha("F1", 1)]) {
      expect(await accion()).toMatchObject({ ok: false, sesionCaducada: true });
    }
  }
  expect(pedir).not.toHaveBeenCalled();
  expect(guardado()).toBe(antes);
});

test("peticiones incorrectas y sin clave", async () => {
  const antes = guardado();
  expect(await buscarFichas(Array(9).fill("F1"))).toMatchObject({ ok: false });
  expect(await buscarFichas("F1" as unknown as string[])).toMatchObject({ ok: false });
  expect(await elegirFicha("X", 1)).toMatchObject({ ok: false, mensaje: expect.stringMatching(/ya no está/) });
  expect(await elegirFicha("F1", "../1" as unknown as number)).toMatchObject({ ok: false, mensaje: expect.stringMatching(/no es correcto/) });
  expect(await elegirFicha("F1", 99)).toMatchObject({ ok: false, mensaje: expect.stringMatching(/ninguna película/) });
  vi.stubEnv("TMDB_CLAVE", "");
  expect(await buscarFichas(["F1"])).toMatchObject({ ok: false, mensaje: expect.stringMatching(/no está activada/) });
  expect(guardado()).toBe(antes);
});

test("con lo guardado dañado no se escribe encima", async () => {
  writeFileSync(join(almacen, "cartelera.json"), "{");
  await expect(buscarFichas(["F1"])).rejects.toThrow(/dañados/);
  expect(guardado()).toBe("{");
});
