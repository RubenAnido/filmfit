import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { planificar } from "@/engine/planificar";
import { REGLAS_POR_DEFECTO, type Marca } from "@/engine/tipos";
import { CINES } from "./cines";
import { separarCsv } from "./csv";
import { aMinutos } from "./fechas";
import { escribirHorarios, leerHorarios } from "./horarios";

const CABECERA =
  "cine_id,fecha,hora,pelicula_id,titulo,director,fecha_estreno_es,duracion_min,version,formato";
// Ejemplo del contrato de datos.
const LINEA = "manoteras,2027-01-08,18:00,F001,El faro de papel,Ana Ejemplo,2027-01-01,120,VOSE,estandar";
const csv = (...lineas: string[]) => [CABECERA, ...lineas].join("\n") + "\n";

function errores(texto: string) {
  const lectura = leerHorarios(texto);
  return lectura.ok ? [] : lectura.errores;
}

describe("fechas", () => {
  test("los minutos siguen contando al pasar de medianoche", () => {
    expect(aMinutos("2027-01-09", "00:30")! - aMinutos("2027-01-08", "23:59")!).toBe(31);
  });
  test("el cambio de hora no altera la cuenta", () => {
    expect(aMinutos("2027-03-29", "00:00")! - aMinutos("2027-03-28", "00:00")!).toBe(24 * 60);
  });
  test.each([["2027-02-30", "18:00"], ["08/01/2027", "18:00"], ["2027-01-08", "24:00"], ["2027-01-08", "9:00"]])(
    "%s %s no es válido",
    (fecha, hora) => expect(aMinutos(fecha, hora)).toBeNull(),
  );
});

describe("separar el CSV", () => {
  test("admite comas, comillas y saltos de línea dentro de un texto", () => {
    expect(separarCsv('a,"b, ""c""\nd",\r\n\r\ne,f,g')).toEqual({
      filas: [
        { linea: 1, campos: ["a", 'b, "c"\nd', ""] },
        { linea: 4, campos: ["e", "f", "g"] },
      ],
    });
  });
  test.each([['a,b\n"c,d', 2], ['a,b"c', 1], ['"a"b,c', 1]])("comillas incorrectas: %j", (texto, linea) => {
    expect(separarCsv(texto)).toEqual({ lineaConError: linea });
  });
});

describe("leer horarios", () => {
  test("lee el ejemplo del contrato, también con BOM y saltos de Windows", () => {
    const lectura = leerHorarios("\uFEFF" + csv(LINEA).replaceAll("\n", "\r\n"));
    expect(lectura).toEqual({
      ok: true,
      cartelera: {
        peliculas: [{ id: "F001", titulo: "El faro de papel", director: "Ana Ejemplo", fechaEstreno: "2027-01-01" }],
        pases: [
          {
            id: "manoteras_2027-01-08_18:00_F001_VOSE_estandar",
            peliculaId: "F001",
            cineId: "manoteras",
            inicio: aMinutos("2027-01-08", "18:00"),
            duracion: 120,
            version: "VOSE",
            formato: "estandar",
          },
        ],
      },
    });
  });

  test("una línea repetida no duplica el pase, y una película con varios pases sale una vez", () => {
    const lectura = leerHorarios(csv(LINEA, LINEA, LINEA.replace("18:00", "20:30")));
    expect(lectura.ok && lectura.cartelera.pases).toHaveLength(2);
    expect(lectura.ok && lectura.cartelera.peliculas).toHaveLength(1);
  });

  test.each([
    ["cine_id", LINEA.replace("manoteras", "otro")],
    ["fecha", LINEA.replace("2027-01-08", "2027-13-08")],
    ["hora", LINEA.replace("18:00", "25:00")],
    ["pelicula_id", LINEA.replace("F001", "")],
    ["titulo", LINEA.replace("El faro de papel", " ")],
    ["fecha_estreno_es", LINEA.replace("2027-01-01", "ayer")],
    ["duracion_min", LINEA.replace("120", "2h")],
    ["version", LINEA.replace("VOSE", "VOS")],
  ])("indica la línea y el campo si falla %s", (campo, mala) => {
    expect(errores(csv(LINEA, mala))).toEqual([{ linea: 3, mensaje: expect.stringMatching(`^${campo}: `) }]);
  });

  test("lee VOSE, VO y vacía, y lo que indicaban los ficheros anteriores", () => {
    const versiones = ["VOSE", "VO", "", "CASTELLANO", "DOBLADA"];
    const lectura = leerHorarios(csv(...versiones.map((version, i) => LINEA.replace("18:00", `1${i}:00`).replace("VOSE", version))));
    if (!lectura.ok) throw new Error();
    expect(lectura.cartelera.pases.map((p) => p.version)).toEqual(["VOSE", "VO", "SIN_MARCA", "SIN_MARCA", "DOBLADA"]);
    expect(leerHorarios(escribirHorarios(lectura.cartelera))).toEqual(lectura);
  });

  test("reúne todos los errores y no devuelve pases", () => {
    const texto = csv(LINEA, LINEA.replace("VOSE", "VOS").replace("120", "0"), "manoteras,2027-01-08");
    expect(errores(texto).map((e) => e.linea)).toEqual([3, 3, 4]);
  });

  test.each([
    ["", "vacío"],
    [CABECERA, "no contiene pases"],
    [csv(LINEA).replace("duracion_min", "duracion"), "Faltan columnas: duracion_min"],
    [csv(LINEA.replace("El faro", '"El faro')), "comillas"],
  ])("rechaza un fichero incorrecto (%#)", (texto, mensaje) => {
    expect(errores(texto)).toEqual([{ linea: expect.any(Number), mensaje: expect.stringContaining(mensaje) }]);
  });
});

describe("datos ficticios", () => {
  const lectura = leerHorarios(readFileSync("data/demo/horarios.csv", "utf8"));
  if (!lectura.ok) throw new Error(JSON.stringify(lectura.errores));
  const { peliculas, pases } = lectura.cartelera;

  test("cubren los cuatro cines y lo que marcan los cines", () => {
    expect(new Set(pases.map((p) => p.cineId))).toEqual(new Set(CINES.map((c) => c.id)));
    expect(new Set(pases.map((p) => p.version))).toEqual(new Set(["VOSE", "VO", "SIN_MARCA"]));
  });

  test("permiten obtener planes para un fin de semana", () => {
    const marcas = new Map<string, Marca>(
      peliculas.slice(0, 6).map((p, i) => [p.id, i < 3 ? "imprescindible" : "me-apetece"]),
    );
    const huecos = [
      { inicio: aMinutos("2027-01-08", "18:00")!, fin: aMinutos("2027-01-09", "01:00")! },
      { inicio: aMinutos("2027-01-09", "16:00")!, fin: aMinutos("2027-01-09", "23:00")! },
    ];
    const { planes } = planificar({
      pases, marcas, huecos, cinesPreferidos: CINES.map((c) => c.id), reglas: REGLAS_POR_DEFECTO,
    });
    expect(planes.length).toBeGreaterThan(1);
    expect(planes[0]!.imprescindiblesFuera).toEqual([]);
  });
});
