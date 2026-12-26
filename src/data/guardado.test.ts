import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { resumirPeliculas } from "@/planes/cartelera-vista";
import { prepararGuardado } from "./cartelera";
import { combinar, escribirGuardado, leerGuardado, resumir, type Guardado } from "./guardado";
import { escribirHorarios, leerHorarios } from "./horarios";
import type { Idiomas } from "./idiomas";

const CABECERA = "cine_id,fecha,hora,pelicula_id,titulo,director,fecha_estreno_es,duracion_min,version,formato";
const AYER = new Date("2027-01-07T10:00:00Z");
const HOY = new Date("2027-01-08T10:00:00Z");

function leer(...lineas: string[]) {
  const lectura = leerHorarios([CABECERA, ...lineas].join("\n"));
  if (!lectura.ok) throw new Error(lectura.errores[0]!.mensaje);
  return lectura.cartelera;
}
const linea = (cine: string, hora: string, id: string, titulo = id, version = "VOSE") =>
  `${cine},2027-01-08,${hora},${id},${titulo},,,120,${version},`;
const cargar = (anterior: Guardado | null, lineas: string[], recogido: Date, idiomas: Idiomas = {}) =>
  // Los idiomas se añaden después de cargar, al buscar las fichas.
  conIdiomas(combinar(anterior, { cartelera: leer(...lineas), recogido }, recogido), idiomas);
const conIdiomas = (guardado: Guardado, idiomas: Idiomas) => ({ ...guardado, idiomas: { ...guardado.idiomas, ...idiomas } });
const pasesDe = ({ cartelera }: Guardado) => cartelera.pases.map(({ cineId, peliculaId }) => `${cineId} ${peliculaId}`);
const idioma = (titulo: string, codigo: string) => ({ titulo, idioma: codigo, tmdbId: 1, manual: false, consultado: "2027-01-01" });

test("escribir y volver a leer los horarios de demo no cambia nada", () => {
  const demo = leerHorarios(readFileSync("data/demo/horarios.csv", "utf8"));
  if (!demo.ok) throw new Error();
  expect(leerHorarios(escribirHorarios(demo.cartelera))).toEqual(demo);
});

test("se conservan comas, comillas y saltos de línea en los títulos", () => {
  const cartelera = leer(linea("nassica", "18:00", "F1", '"Hola, ""tú""\nadiós"'));
  expect(cartelera.peliculas[0]!.titulo).toBe('Hola, "tú"\nadiós');
  expect(leerHorarios(escribirHorarios(cartelera))).toEqual({ ok: true, cartelera });
});

test("cargar dos veces lo mismo no duplica pases", () => {
  const lineas = [linea("nassica", "18:00", "F1"), linea("manoteras", "20:00", "F1")];
  const una = cargar(null, lineas, HOY);
  expect(cargar(una, lineas, HOY)).toEqual(una);
});

test("un cine que falta conserva sus datos y su fecha; uno que viene se sustituye entero", () => {
  const antes = cargar(null, [linea("nassica", "18:00", "F1"), linea("manoteras", "18:00", "F2"), linea("manoteras", "20:00", "F3")], AYER);
  const ahora = cargar(antes, [linea("manoteras", "22:00", "F4")], HOY);
  expect(pasesDe(ahora)).toEqual(["manoteras F4", "nassica F1"]);
  // F2 y F3 ya no se proyectan en ningún sitio.
  expect(ahora.cartelera.peliculas.map(({ id }) => id)).toEqual(["F4", "F1"]);
  expect(ahora.recogidos).toEqual({ nassica: AYER, manoteras: HOY });

  const { datosReales, atrasados } = prepararGuardado(ahora);
  expect(datosReales).toEqual(HOY);
  expect(atrasados).toEqual([{ cine: "Nassica", recogido: AYER }]);
  expect(resumir(ahora, new Set(["manoteras"]))).toEqual({
    cines: [
      { nombre: "Manoteras", pases: 1, desde: "2027-01-08", hasta: "2027-01-08", conservadoDe: null },
      { nombre: "Nassica", pases: 1, desde: "2027-01-08", hasta: "2027-01-08", conservadoDe: AYER },
    ],
    sinDatos: ["Méndez Álvaro", "Parquesur"],
    peliculas: 2,
  });
});

test("una película repetida en la carga anterior usa los datos nuevos", () => {
  const antes = cargar(null, [linea("nassica", "18:00", "F1", "Antiguo")], AYER);
  const ahora = cargar(antes, [linea("manoteras", "18:00", "F1", "Nuevo")], HOY);
  expect(ahora.cartelera.peliculas.map(({ titulo }) => titulo)).toEqual(["Nuevo"]);
  expect(ahora.cartelera.pases).toHaveLength(2);
});

test("los idiomas conocidos se conservan aunque no se vuelvan a cargar", () => {
  const lineas = ["F1", "F2"].map((id) => linea("nassica", "18:00", id, id, ""));
  const antes = cargar(null, lineas, AYER, { F1: { ...idioma("F1", "es"), paises: ["ES"] } });
  const ahora = cargar(antes, lineas, HOY, { F2: idioma("F2", "en") });
  expect(prepararGuardado(ahora).cartelera.pases.map(({ version }) => version)).toEqual(["ESPAÑOLA", "DOBLADA"]);
});

test("lo guardado se recupera igual", () => {
  const guardado = cargar(null, [linea("nassica", "00:30", "F1", "Ñandú")], HOY, { F1: idioma("Ñandú", "es") });
  expect(leerGuardado(escribirGuardado(guardado))).toEqual(guardado);
});

test("un documento dañado o de otra versión no se interpreta", () => {
  const bueno = JSON.parse(escribirGuardado(cargar(null, [linea("nassica", "18:00", "F1")], HOY)));
  const casos = [{ version: 2 }, { horarios: "x" }, { horarios: undefined }, { idiomas: "{" }, { recogidos: {} }, { recogidos: { nassica: "ayer" } }, { cargado: "x" }];
  for (const cambio of casos) expect(leerGuardado(JSON.stringify({ ...bueno, ...cambio }))).toBeNull();
  for (const texto of ["", "null", "{", "[]"]) expect(leerGuardado(texto)).toBeNull();
});

/** Como se ven en la lista, por orden de título. */
const verPeliculas = (guardado: Guardado) => resumirPeliculas(prepararGuardado(guardado).cartelera);

test("cada película lleva sus países con nombre, salvo que no se conozcan", () => {
  const con = (titulo: string, paises?: string[]) => ({ ...idioma(titulo, "en"), paises });
  const lineas = ["F1", "F2", "F3", "F4", "F5"].map((id) => linea("nassica", "18:00", id));
  const idiomas = { F1: con("F1", ["US", "CA"]), F2: con("Otra", ["US"]), F3: con("F3", []), F4: con("F4"), F5: con("F5", ["XG"]) };
  const guardado = cargar(null, lineas, HOY, idiomas);
  expect(verPeliculas(guardado).map(({ paises }) => paises)).toEqual(["Estados Unidos y Canadá", "", "", "", ""]);
  expect(leerGuardado(escribirGuardado(guardado))!.idiomas.F1!.paises).toEqual(["US", "CA"]);
});

test("cada película lleva su cartel, salvo que haya cambiado de título", () => {
  const con = (titulo: string, cartel?: string | null) => ({ ...idioma(titulo, "en"), cartel });
  const lineas = ["F1", "F2", "F3", "F4"].map((id) => linea("nassica", "18:00", id));
  const idiomas = { F1: con("F1", "/a-1.jpg"), F2: con("Otra", "/b.jpg"), F3: con("F3", null), F4: con("F4") };
  const guardado = cargar(null, lineas, HOY, idiomas);
  expect(verPeliculas(guardado).map(({ cartel }) => cartel)).toEqual(["/a-1.jpg", null, null, null]);
  expect(leerGuardado(escribirGuardado(guardado))!.idiomas.F1!.cartel).toBe("/a-1.jpg");
  // Solo se admite el nombre de un fichero: no debe poder apuntar a otro sitio.
  for (const malo of ["https://x.example/a.jpg", "/../a.jpg", "/a.svg", 3]) {
    const documento = JSON.parse(escribirGuardado(guardado));
    documento.idiomas = documento.idiomas.replace('"/a-1.jpg"', JSON.stringify(malo));
    expect(leerGuardado(JSON.stringify(documento))).toBeNull();
  }
});
