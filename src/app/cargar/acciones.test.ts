import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { carteleraDeLaPagina } from "@/acceso/cartelera-permitida";
import { escribirIdiomas } from "@/data/idiomas";
import { obtenerAlmacen } from "@/almacen/almacen";
import { pedirAlternativas, pedirPases, pedirPlanes } from "../acciones";
import { cargarHorarios, compartirHorarios } from "./acciones";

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
  expect(await pedirPases("real", "R1")).toBe("sesion-caducada");
  expect(await pedirPases("publico", "R1")).toBe("retirados");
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

describe("compartir los horarios", () => {
  const HUECOS = [{ fecha: "2027-01-08", inicio: "17:00", fin: "23:00" }];
  const salir = () => void (recibidas = new Headers());
  const vePublico = async () => (await carteleraDeLaPagina()).origen;

  beforeEach(async () => {
    await cargarHorarios(formulario(CSV));
  });

  test("empiezan sin compartir, y al compartirlos los ve cualquiera", async () => {
    salir();
    expect(await vePublico()).toBe("demo");
    entrarComo("123");
    expect(await compartirHorarios(true)).toBeNull();
    expect(await carteleraDeLaPagina()).toMatchObject({ origen: "real", publico: true });

    for (const quien of [salir, () => entrarComo("456")]) {
      quien();
      const pagina = await carteleraDeLaPagina();
      expect(pagina).toMatchObject({ origen: "publico", puedeCargar: false });
      expect(pagina.cartelera.peliculas.map(({ id }) => id)).toEqual(["R1"]);
      expect(await pedirPases("publico", "R1")).toHaveLength(1);
      expect(await pedirAlternativas("publico", "R1", HUECOS)).toHaveLength(1);
      expect(await pedirPlanes("publico", { marcas: { R1: "imprescindible" }, huecos: HUECOS })).toMatchObject({ ok: true });
      // Compartir no da permiso para nada más.
      expect(await pedirPases("real", "R1")).toBe("sesion-caducada");
      expect(await cargarHorarios(formulario(CSV))).toMatchObject({ ok: false, sesionCaducada: true });
      expect(await compartirHorarios(false)).toMatch(/sesión/);
    }
    expect(await vePublico()).toBe("publico");
  });

  test("al dejar de compartirlos, las páginas abiertas dejan de recibirlos", async () => {
    await compartirHorarios(true);
    await compartirHorarios(false);
    salir();
    expect(await vePublico()).toBe("demo");
    expect(await pedirPases("publico", "R1")).toBe("retirados");
    expect(await pedirPlanes("publico", { marcas: {}, huecos: HUECOS })).toMatchObject({ mensaje: expect.stringMatching(/no están disponibles/) });
  });

  test("se conserva al cargar otros, y un valor extraño no los comparte", async () => {
    await compartirHorarios(true);
    await cargarHorarios(formulario(CSV));
    expect((await carteleraDeLaPagina()).publico).toBe(true);
    await compartirHorarios("sí" as unknown as boolean);
    expect((await carteleraDeLaPagina()).publico).toBe(false);
  });

  test("lo guardado antes de existir la opción no es público", async () => {
    const documento = JSON.parse(guardado());
    delete documento.publico;
    writeFileSync(join(almacen, "cartelera.json"), JSON.stringify(documento));
    expect((await carteleraDeLaPagina()).publico).toBe(false);
  });

  test("con horarios caducados o ilegibles, el visitante ve la demo", async () => {
    await compartirHorarios(true);
    salir();
    vi.setSystemTime(new Date("2027-01-08T17:00:00Z")); // Las 18:00 en Madrid, hora del único pase.
    expect(await vePublico()).toBe("demo");
    vi.setSystemTime(new Date("2027-01-07T12:00:00Z"));
    expect(await vePublico()).toBe("publico");

    const aviso = vi.spyOn(console, "error").mockImplementation(() => {});
    writeFileSync(join(almacen, "cartelera.json"), "{");
    expect(await vePublico()).toBe("demo");
    expect(aviso).toHaveBeenCalledOnce();
    aviso.mockRestore();
  });

  test("si el almacén no contesta, el visitante no se queda esperando", async () => {
    salir();
    const aviso = vi.spyOn(console, "error").mockImplementation(() => {});
    const leer = vi.spyOn(obtenerAlmacen()!, "leer").mockReturnValue(new Promise(() => {}));
    vi.useFakeTimers({ now: new Date("2027-01-07T12:00:00Z") });
    const pagina = carteleraDeLaPagina();
    await vi.advanceTimersByTimeAsync(4000);
    expect((await pagina).origen).toBe("demo");
    leer.mockRestore();
    aviso.mockRestore();
  });

  test("sin inicio de sesión configurado no se comparte nada", async () => {
    await compartirHorarios(true);
    vi.stubEnv("FILMFIT_PROPIETARIO", undefined);
    expect(await vePublico()).toBe("demo");
    expect(await pedirPases("publico", "R1")).toBe("retirados");
  });
});

test("sin horarios cargados no hay nada que compartir", async () => {
  expect(await compartirHorarios(true)).toMatch(/Cárgalos antes/);
  expect(readdirSync(almacen)).toEqual([]);
});
