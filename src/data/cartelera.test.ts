import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import { cargarCartelera } from "./cartelera";
import { escribirIdiomas } from "./idiomas";

const CABECERA =
  "cine_id,fecha,hora,pelicula_id,titulo,director,fecha_estreno_es,duracion_min,version,formato";
let carpeta: string;

function escribir(ruta: string, titulo: string, segundos: number) {
  const destino = join(carpeta, ruta);
  writeFileSync(destino, `${CABECERA}\nmanoteras,2027-01-08,18:00,F1,${titulo},,,120,VOSE,\n`);
  utimesSync(destino, segundos, segundos);
}

function cargar(permitirReales: boolean) {
  const { cartelera, datosReales } = cargarCartelera(carpeta, permitirReales);
  return { titulo: cartelera.peliculas[0]!.titulo, datosReales };
}

// Cada prueba usa una carpeta nueva en la temporal del sistema.
beforeEach(() => {
  carpeta = mkdtempSync(join(tmpdir(), "filmfit-"));
  mkdirSync(join(carpeta, "demo"));
  mkdirSync(join(carpeta, "real"));
  escribir("demo/horarios.csv", "Ficticia", 1000);
});

test("sin fichero real, usa los datos ficticios", () => {
  expect(cargar(true)).toEqual({ titulo: "Ficticia", datosReales: null });
});

test("usa el fichero real más reciente, se llame como se llame", () => {
  escribir("real/z-antiguo.csv", "Antigua", 2000);
  escribir("real/horarios (1).csv", "Reciente", 3000);
  expect(cargar(true)).toEqual({ titulo: "Reciente", datosReales: new Date(3_000_000) });
});

test("si no se permiten, ignora los datos reales aunque existan", () => {
  escribir("real/horarios.csv", "Real", 2000);
  expect(cargar(false)).toEqual({ titulo: "Ficticia", datosReales: null });
});

test("fuera de desarrollo no se permiten por defecto", () => {
  escribir("real/horarios.csv", "Real", 2000);
  expect(process.env.NODE_ENV).not.toBe("development");
  expect(cargarCartelera(carpeta).datosReales).toBeNull();
});

test("al cambiar el fichero, se vuelve a leer", () => {
  escribir("real/horarios.csv", "Primera", 2000);
  expect(cargar(true).titulo).toBe("Primera");
  escribir("real/horarios.csv", "Segunda", 3000);
  expect(cargar(true).titulo).toBe("Segunda");
});

test("un fichero real incorrecto da error, no pasa a los ficticios", () => {
  writeFileSync(join(carpeta, "real/horarios.csv"), "esto no es la cartelera");
  expect(() => cargar(true)).toThrow(/horarios\.csv\. Línea 1: Faltan columnas/);
});

test("aplica los idiomas guardados junto a la cartelera, y se entera si cambian", () => {
  const horarios = `${CABECERA}\nmanoteras,2027-01-08,18:00,F1,Real,,,120,CASTELLANO,\n`;
  writeFileSync(join(carpeta, "real/horarios.csv"), horarios);
  const idiomas = join(carpeta, "real/idiomas.json");
  const ver = () => {
    const { cartelera, usaTmdb } = cargarCartelera(carpeta, true);
    return [cartelera.pases[0]!.version, usaTmdb];
  };
  const guardar = (idioma: string, tmdbId: number | null, segundos: number) => {
    const guardado = { titulo: "Real", idioma, tmdbId, manual: tmdbId === null, consultado: "2027-01-01" };
    writeFileSync(idiomas, escribirIdiomas({ F1: guardado }));
    utimesSync(idiomas, segundos, segundos);
  };
  expect(ver()).toEqual(["CASTELLANO", false]);
  guardar("en", 7, 2000);
  expect(ver()).toEqual(["DOBLADA", true]);
  guardar("es", null, 3000);
  expect(ver()).toEqual(["ESPAÑOLA", false]);

  const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
  writeFileSync(idiomas, "{");
  expect(ver()).toEqual(["CASTELLANO", false]);
  expect(aviso).toHaveBeenCalledOnce();
  aviso.mockRestore();
});
