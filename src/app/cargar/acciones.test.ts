import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { carteleraDeLaPagina } from "@/acceso/cartelera-permitida";
import { escribirIdiomas } from "@/data/idiomas";
import { pedirPases } from "../acciones";
import { cargarHorarios } from "./acciones";

let recibidas = new Headers();
vi.mock("next/headers", () => ({ headers: async () => recibidas }));

const CABECERA = "cine_id,fecha,hora,pelicula_id,titulo,director,fecha_estreno_es,duracion_min,version,formato";
const CSV = `${CABECERA}\nnassica,2027-01-08,18:00,R1,Película,,,120,CASTELLANO,\n`;
let almacen: string;

function formulario(horarios: BlobPart | null, idiomas?: string, recogido = "1700000000000") {
  const datos = new FormData();
  if (horarios !== null) datos.set("horarios", new File([horarios], "horarios.csv"));
  if (idiomas !== undefined) datos.set("idiomas", new File([idiomas], "idiomas.json"));
  datos.set("recogido", recogido);
  return datos;
}

function entrarComo(id: string) {
  recibidas = new Headers({ "X-MS-CLIENT-PRINCIPAL-ID": id, "X-MS-CLIENT-PRINCIPAL-IDP": "github" });
}
const guardado = () => readFileSync(join(almacen, "cartelera.json"), "utf8");

beforeEach(() => {
  // Antes de los pases de las pruebas.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-07T12:00:00Z") });
  almacen = mkdtempSync(join(tmpdir(), "filmfit-"));
  vi.stubEnv("FILMFIT_ALMACEN", almacen);
  vi.stubEnv("FILMFIT_PROPIETARIO", "123");
  entrarComo("123");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

test("al cargar, el propietario pasa de la demo a sus horarios", async () => {
  expect(await carteleraDeLaPagina()).toMatchObject({ origen: "demo", puedeCargar: true });
  expect(await cargarHorarios(formulario(CSV))).toMatchObject({ ok: true, resumen: { peliculas: 1, sinConfirmar: 1 } });
  const pagina = await carteleraDeLaPagina();
  expect(pagina).toMatchObject({ origen: "real", datosReales: new Date(1_700_000_000_000) });
  expect(await pedirPases("real", "R1")).toHaveLength(1);
});

test.each([
  ["un visitante", () => void (recibidas = new Headers())],
  ["otra cuenta", () => entrarComo("456")],
])("%s no puede cargar ni ver lo cargado", async (_, cambiar) => {
  await cargarHorarios(formulario(CSV));
  const antes = guardado();
  cambiar();
  expect(await cargarHorarios(formulario(CSV.replace("R1", "R2")))).toMatchObject({ ok: false, sesionCaducada: true });
  expect(guardado()).toBe(antes);
  expect(await carteleraDeLaPagina()).toMatchObject({ origen: "demo", puedeCargar: false });
  expect(await pedirPases("real", "R1")).toBeNull();
});

test("con el fichero de idiomas se distingue lo doblado", async () => {
  const idiomas = escribirIdiomas({
    R1: { titulo: "Película", idioma: "en", tmdbId: 1, manual: false, consultado: "2027-01-01" },
  });
  expect(await cargarHorarios(formulario(CSV, idiomas))).toMatchObject({ ok: true, resumen: { sinConfirmar: 0 } });
  expect((await carteleraDeLaPagina()).cartelera.pases[0]!.version).toBe("DOBLADA");
});

test.each([
  ["sin fichero", formulario(null), /Elige el fichero/],
  ["vacío", formulario(""), /Elige el fichero/],
  ["en otra codificación", formulario(new Uint8Array([0x70, 0xed, 0x61])), /UTF-8/],
  ["que no es la cartelera", formulario("hola"), /Línea 1: Faltan columnas/],
  ["con un cine desconocido", formulario(CSV.replace("nassica", "otro")), /Línea 2: cine_id/],
  ["con idiomas incorrectos", formulario(CSV, "{}"), /fichero de idiomas/],
  ["con idiomas vacíos", formulario(CSV, ""), /fichero de idiomas/],
])("un envío %s se rechaza y no cambia nada", async (_, datos, mensaje) => {
  await cargarHorarios(formulario(CSV));
  const antes = guardado();
  const resultado = await cargarHorarios(datos);
  expect(resultado).toMatchObject({ ok: false, errores: [expect.stringMatching(mensaje)] });
  expect(guardado()).toBe(antes);
  expect(readdirSync(almacen)).toEqual(["cartelera.json"]);
});

test("con muchos errores se muestran los primeros", async () => {
  const resultado = await cargarHorarios(formulario(CABECERA + "\nx".repeat(25)));
  if (resultado.ok) throw new Error();
  expect(resultado.errores).toHaveLength(11);
  expect(resultado.errores.at(-1)).toBe("Y 15 errores más.");
});

test("si lo guardado está dañado, no se sustituye", async () => {
  writeFileSync(join(almacen, "cartelera.json"), "{");
  expect(await cargarHorarios(formulario(CSV))).toMatchObject({ ok: false, errores: [expect.stringMatching(/dañados/)] });
  expect(guardado()).toBe("{");
});

test.each(["", "x", "-5", "99999999999999"])("una fecha de fichero no creíble (%j) se cambia por la actual", async (fecha) => {
  const antes = Date.now();
  await cargarHorarios(formulario(CSV, undefined, fecha));
  expect((await carteleraDeLaPagina()).datosReales!.getTime()).toBeGreaterThanOrEqual(antes);
});

test("sin almacén configurado no se puede cargar", async () => {
  vi.stubEnv("FILMFIT_ALMACEN", undefined);
  expect(await cargarHorarios(formulario(CSV))).toMatchObject({ ok: false, errores: [expect.stringMatching(/no está activada/)] });
  expect((await carteleraDeLaPagina()).puedeCargar).toBe(false);
});
