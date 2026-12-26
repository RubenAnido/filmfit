import { describe, expect, test, vi } from "vitest";
import { crearCliente, ErrorDeTmdb } from "./cliente";

const CORTA = "0123456789abcdef0123456789abcdef";
const LARGA = "clave.larga.inventada";
const json = (datos: unknown, status = 200, headers = {}) => new Response(JSON.stringify(datos), { status, headers });
const falso = (...respuestas: (Response | Error)[]) =>
  vi.fn<typeof fetch>(async () => {
    const siguiente = respuestas.shift()!;
    if (siguiente instanceof Error) throw siguiente;
    return siguiente;
  });

test("busca en español y devuelve como mucho cinco", async () => {
  const pedir = falso(json({ results: [1, 2, 3, 4, 5, 6].map((id) => ({ id })) }));
  expect(await crearCliente(LARGA, pedir).buscar("Año & cero")).toEqual([1, 2, 3, 4, 5]);
  const direccion = new URL(String(pedir.mock.calls[0]![0]));
  expect(direccion.pathname).toBe("/3/search/movie");
  expect(Object.fromEntries(direccion.searchParams)).toEqual({ language: "es-ES", query: "Año & cero", include_adult: "false" });
  expect(pedir.mock.calls[0]![1]?.headers).toMatchObject({ Authorization: `Bearer ${LARGA}` });
});

test("la clave corta va como parámetro", async () => {
  const pedir = falso(json({ results: [] }));
  await crearCliente(CORTA, pedir).buscar("A");
  expect(new URL(String(pedir.mock.calls[0]![0])).searchParams.get("api_key")).toBe(CORTA);
  expect(pedir.mock.calls[0]![1]?.headers).not.toHaveProperty("Authorization");
});

test("de la ficha solo toma a quien dirige", async () => {
  const crew = [{ job: "Producer", name: "P" }, { job: "Director", name: "D1" }, { job: "Director", name: "D2" }];
  const pedir = falso(
    json({ title: "T", original_title: "O", original_language: "en", origin_country: ["US", "mal"], production_countries: [{ iso_3166_1: "ES" }], release_date: "2026-01-02", overview: " Trata de… ", genres: [{ id: 1, name: "Drama" }], poster_path: "/aB-1.jpg", credits: { crew } }),
  );
  expect(await crearCliente(LARGA, pedir).ficha(7)).toEqual({
    id: 7, titulo: "T", tituloOriginal: "O", idioma: "en", paises: ["US"], estreno: "2026-01-02", estrenoEnEspana: "",
    argumento: "Trata de…", generos: ["Drama"], directores: ["D1", "D2"], cartel: "/aB-1.jpg",
  });
  expect(new URL(String(pedir.mock.calls[0]![0])).searchParams.get("append_to_response")).toBe("credits,release_dates");
});

test.each<[string, [tipo: number, fecha: string][], string]>([
  ["el primero en cines, sin preestrenos", [[1, "2025-09-01"], [3, "2026-03-01"], [3, "2025-12-25"], [4, "2025-10-01"]], "2025-12-25"],
  ["antes el general que el limitado", [[2, "2025-11-26"], [3, "2025-12-25"]], "2025-12-25"],
  ["el limitado, si no hay otro", [[2, "2025-11-26"]], "2025-11-26"],
  ["ninguno, si solo hay preestrenos", [[1, "2025-09-01"]], ""],
  ["ninguno, si la fecha está dañada", [[3, "pronto"]], ""],
])("estreno en España: %s", async (_, estrenos, esperado) => {
  const deEspana = estrenos.map(([type, fecha]) => ({ type, release_date: `${fecha}T00:00:00.000Z` }));
  const results = [
    { iso_3166_1: "US", release_dates: [{ type: 3, release_date: "2025-01-01T00:00:00.000Z" }] },
    { iso_3166_1: "ES", release_dates: deEspana },
  ];
  expect(await crearCliente(LARGA, falso(json({ release_dates: { results } }))).ficha(7)).toMatchObject({ estrenoEnEspana: esperado });
});

test("una película que no existe es null", async () => {
  expect(await crearCliente(LARGA, falso(json({}, 404))).ficha(7)).toBeNull();
});

test("si TMDB pide ir más despacio, espera y repite", async () => {
  vi.useFakeTimers();
  const pedir = falso(json({}, 429, { "Retry-After": "2" }), json({ results: [{ id: 9 }] }));
  const resultado = crearCliente(LARGA, pedir).buscar("A");
  await vi.advanceTimersByTimeAsync(1900);
  expect(pedir).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(200);
  expect(await resultado).toEqual([9]);
  vi.useRealTimers();
});

describe("errores", () => {
  test.each<[string, Response | Error, string]>([
    ["clave incorrecta", json({}, 401), "rechaza la clave"],
    ["fallo de TMDB", json({}, 500), "error 500"],
    ["sin conexión", new Error(`fallo en https://x?api_key=${CORTA}`), "No se puede conectar"],
  ])("%s: mensaje claro y sin la clave", async (_, respuesta, mensaje) => {
    const error = await crearCliente(CORTA, falso(respuesta)).buscar("A").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorDeTmdb);
    expect(String(error)).toContain(mensaje);
    expect(JSON.stringify(error, Object.getOwnPropertyNames(error))).not.toContain(CORTA);
  });
});
