import { describe, expect, test } from "vitest";
import { leerHorarios } from "./horarios";
import { aplicarFichas, escribirIdiomas, leerIdiomas, nombrarPaises, type IdiomaGuardado } from "./idiomas";

const guardado: IdiomaGuardado = { titulo: "A", idioma: "es", tmdbId: 7, manual: false, consultado: "2027-01-01" };

const detalles = { titulo: "Á", argumento: "", estreno: "2015-11-20", estrenoEnEspana: "", generos: ["Drama"] };

test("lo guardado se recupera igual", () => {
  const idiomas = { F1: guardado, F2: { ...guardado, idioma: null, tmdbId: null, detalles: null }, F3: { ...guardado, detalles } };
  expect(leerIdiomas(escribirIdiomas(idiomas))).toEqual(idiomas);
});

test.each([
  ["texto dañado", "{"],
  ["otra versión", JSON.stringify({ version: 2, peliculas: {} })],
  ["sin películas", JSON.stringify({ version: 1 })],
  ["un idioma incorrecto", JSON.stringify({ version: 1, peliculas: { F1: { ...guardado, idioma: "español" } } })],
  ["un país incorrecto", JSON.stringify({ version: 1, peliculas: { F1: { ...guardado, paises: ["España"] } } })],
  ["una fecha incorrecta", JSON.stringify({ version: 1, peliculas: { F1: { ...guardado, detalles: { ...detalles, estreno: "ayer" } } } })],
  ["detalles incompletos", JSON.stringify({ version: 1, peliculas: { F1: { ...guardado, detalles: { titulo: "Á" } } } })],
])("rechaza %s, sin aprovechar una parte", (_, texto) => {
  expect(leerIdiomas(texto)).toBeNull();
});

test("añade el título de TMDB sin perder el del cine, salvo que sea de otra película", () => {
  const peliculas = ["F1", "F2", "F3"].map((id) => ({ id, titulo: id === "F2" ? "B" : "A", director: "", fechaEstreno: "" }));
  const conTitulo = { ...guardado, detalles };
  const idiomas = { F1: conTitulo, F2: conTitulo, F3: { ...guardado, detalles: { ...detalles, titulo: "" } } };
  const vistas = aplicarFichas({ peliculas, pases: [] }, idiomas).peliculas;
  expect(vistas.map(({ titulo, tituloTmdb }) => [titulo, tituloTmdb])).toEqual([["A", "Á"], ["B", undefined], ["A", undefined]]);
});

describe("pases sin marca", () => {
  const identificar = (version: string, datos: Partial<IdiomaGuardado>) => {
    const cabecera = "cine_id,fecha,hora,pelicula_id,titulo,director,fecha_estreno_es,duracion_min,version,formato";
    const lectura = leerHorarios(`${cabecera}\nnassica,2027-01-08,18:00,F1,A,,,90,${version},`);
    if (!lectura.ok) throw new Error(JSON.stringify(lectura.errores));
    return aplicarFichas(lectura.cartelera, { F1: { ...guardado, ...datos } }).pases[0]!.version;
  };

  test.each<[string, Partial<IdiomaGuardado>, string]>([
    ["española", { paises: ["ES"], idioma: "es" }, "ESPAÑOLA"],
    ["española en catalán", { paises: ["ES"], idioma: "ca" }, "ESPAÑOLA"],
    ["española con otro país", { paises: ["FR", "ES"], idioma: "fr" }, "ESPAÑOLA"],
    ["argentina: ni española ni doblada", { paises: ["AR"], idioma: "es" }, "EN_ESPAÑOL"],
    ["extranjera", { paises: ["US"], idioma: "en" }, "DOBLADA"],
    ["en español, sin país", { paises: [], idioma: "es" }, "SIN_MARCA"],
    ["en catalán, sin país", { idioma: "ca" }, "SIN_MARCA"],
    ["en inglés, guardada antes de usar los países", { idioma: "en" }, "DOBLADA"],
    ["extranjera sin idioma", { paises: ["US"], idioma: null }, "SIN_MARCA"],
    ["sin ficha", { idioma: null, tmdbId: null }, "SIN_MARCA"],
    ["con otro título", { titulo: "Otra", paises: ["ES"] }, "SIN_MARCA"],
  ])("%s", (_, datos, esperada) => expect(identificar("", datos)).toBe(esperada));

  test.each(["VOSE", "VO"])("lo que marca el cine no cambia: %s", (version) => {
    expect(identificar(version, { paises: ["US"], idioma: "en" })).toBe(version);
  });
});

test("nombra los países y omite los que no tienen nombre", () => {
  expect(nombrarPaises(["US", "XG", "CA"])).toBe("Estados Unidos y Canadá");
  expect(nombrarPaises(["XG"])).toBe("");
});
