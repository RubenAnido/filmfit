import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { carteleraDeLaPagina, type Origen } from "@/acceso/cartelera-permitida";
import { pedirAlternativas, pedirPelicula, pedirPlanes } from "./acciones";

let recibidas = new Headers();
vi.mock("next/headers", () => ({ headers: async () => recibidas }));

const CABECERA = "cine_id,fecha,hora,pelicula_id,titulo,director,fecha_estreno_es,duracion_min,version,formato";
const HUECOS = [{ fecha: "2027-01-08", inicio: "17:00", fin: "23:00" }];
let carpeta: string;

function escribir(origen: Origen, peliculaId: string) {
  const texto = `${CABECERA}\nmanoteras,2027-01-08,18:00,${peliculaId},Título ${peliculaId},,,120,VOSE,\n`;
  writeFileSync(join(carpeta, "data", origen, "horarios.csv"), texto);
}

function entrarComo(id: string) {
  recibidas = new Headers({
    "X-MS-CLIENT-PRINCIPAL-ID": id,
    "X-MS-CLIENT-PRINCIPAL-IDP": "github",
    "X-MS-CLIENT-PRINCIPAL-NAME": "ana",
  });
}

const planes = (origen: Origen, id: string) => pedirPlanes(origen, { marcas: { [id]: "imprescindible" }, huecos: HUECOS });

/** Solo los pases, o el motivo por el que no se dan. */
async function pedirPases(origen: Origen, peliculaId: string) {
  const respuesta = await pedirPelicula(origen, peliculaId);
  return typeof respuesta === "string" ? respuesta : respuesta.dias;
}

// Una carpeta nueva por prueba, con una película distinta en cada cartelera.
beforeEach(() => {
  // Antes de los pases de las pruebas.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-07T12:00:00Z") });
  carpeta = mkdtempSync(join(tmpdir(), "filmfit-"));
  mkdirSync(join(carpeta, "data/demo"), { recursive: true });
  mkdirSync(join(carpeta, "data/real"));
  escribir("demo", "D1");
  escribir("real", "R1");
  vi.spyOn(process, "cwd").mockReturnValue(carpeta);
  vi.stubEnv("FILMFIT_PROPIETARIO", "123");
  recibidas = new Headers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

test("el propietario ve los datos reales y planifica con ellos", async () => {
  entrarComo("123");
  const pagina = await carteleraDeLaPagina();
  expect(pagina.origen).toBe("real");
  expect(pagina.cartelera.peliculas.map(({ id }) => id)).toEqual(["R1"]);
  expect(await planes("real", "R1")).toMatchObject({ ok: true });
  expect(await pedirPases("real", "R1")).toHaveLength(1);
  expect(await pedirAlternativas("real", "R1", HUECOS)).toHaveLength(1);
});

test.each([
  ["un visitante", () => {}],
  ["otra cuenta", () => entrarComo("456")],
  [
    "quien imita al propietario sin el inicio de sesión configurado",
    () => {
      entrarComo("123");
      vi.stubEnv("FILMFIT_PROPIETARIO", undefined);
    },
  ],
])("%s ve la demo y ninguna petición le da datos reales", async (_, preparar) => {
  preparar();
  const pagina = await carteleraDeLaPagina();
  expect(pagina.origen).toBe("demo");
  expect(pagina.cartelera.peliculas.map(({ id }) => id)).toEqual(["D1"]);
  expect(await planes("demo", "D1")).toMatchObject({ ok: true });

  expect(await planes("real", "R1")).toEqual({ ok: false, mensaje: "Tu sesión ha caducado.", sesionCaducada: true });
  expect(await pedirPases("real", "R1")).toBe("sesion-caducada");
  expect(await pedirAlternativas("real", "R1", HUECOS)).toBe("sesion-caducada");
});

test("una página abierta como visitante sigue con la demo aunque se entre en otra pestaña", async () => {
  entrarComo("123");
  expect(await pedirPases("demo", "D1")).toHaveLength(1);
});

test("un origen desconocido se trata como la demo", async () => {
  entrarComo("123");
  expect(await pedirPases("otro" as Origen, "D1")).toHaveLength(1);
});

test("sin horarios reales, el propietario ve la demo, y una página antigua da error", async () => {
  mkdirSync(join(carpeta, "vacia/data/demo"), { recursive: true });
  carpeta = join(carpeta, "vacia");
  escribir("demo", "D1");
  vi.spyOn(process, "cwd").mockReturnValue(carpeta);
  entrarComo("123");
  expect((await carteleraDeLaPagina()).origen).toBe("demo");
  await expect(planes("real", "R1")).rejects.toThrow("Ya no hay horarios reales");
});

test("en desarrollo se usan los datos reales sin entrar", async () => {
  vi.stubEnv("FILMFIT_PROPIETARIO", undefined);
  vi.stubEnv("NODE_ENV", "development");
  expect((await carteleraDeLaPagina()).origen).toBe("real");
  expect(await pedirPases("real", "R1")).toHaveLength(1);
});

test("los pases empezados dejan de darse, y la demo pasa al fin de semana siguiente", async () => {
  entrarComo("123");
  vi.setSystemTime(new Date("2027-01-08T17:00:00Z")); // Las 18:00 en Madrid.
  expect(await pedirPases("real", "R1")).toEqual([]);
  expect(await pedirAlternativas("real", "R1", HUECOS)).toEqual([]);
  expect(await planes("real", "R1")).toMatchObject({ ok: false, mensaje: expect.stringMatching(/no les quedan/) });
  expect(await pedirPases("demo", "D1")).toMatchObject([{ fecha: "2027-01-15" }]);
});
