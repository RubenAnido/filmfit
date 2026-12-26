import { expect, test } from "vitest";
import { leerHorarios } from "@/data/horarios";
import { detallesDePelicula, pasesDePelicula, resumirPeliculas } from "./cartelera-vista";

const linea = (cine: string, fecha: string, hora: string, id: string, titulo: string, resto: string) =>
  `${cine},2027-01-${fecha},${hora},${id},${titulo},Ana,,${resto}`;
const lectura = leerHorarios(
  [
    "cine_id,fecha,hora,pelicula_id,titulo,director,fecha_estreno_es,duracion_min,version,formato",
    linea("nassica", "09", "00:15", "F1", "Zorro", "150,VOSE,IMAX+3D"),
    linea("nassica", "08", "20:00", "F1", "Zorro", "151,,estandar"),
    linea("manoteras", "08", "22:00", "F1", "Zorro", "150,VOSE,"),
    linea("manoteras", "08", "18:00", "F1", "Zorro", "150,VOSE,estandar"),
    linea("parquesur", "08", "18:00", "F2", "Ámbar", "90,,estandar"),
    linea("parquesur", "08", "18:00", "F3", "Barco", "90,,estandar"),
  ].join("\n"),
);
if (!lectura.ok) throw new Error(JSON.stringify(lectura.errores));
const { cartelera } = lectura;

test("resume cada película una vez, por orden alfabético y sin que influyan las tildes", () => {
  const ficha = { titulo: "Zorro", idioma: "it", tmdbId: 1, paises: ["IT"], cartel: "/z.jpg", manual: false, consultado: "2027-01-01" };
  const peliculas = cartelera.peliculas.map((pelicula) => (pelicula.id === "F1" ? { ...pelicula, ficha } : pelicula));
  const resumen = resumirPeliculas({ ...cartelera, peliculas });
  expect(resumen.map((p) => p.titulo)).toEqual(["Ámbar", "Barco", "Zorro"]);
  expect(resumen[0]).toMatchObject({ cartel: null, paises: "" });
  expect(resumen[2]).toEqual({
    id: "F1", titulo: "Zorro", reposicion: false, director: "Ana", duracionMin: 151,
    paises: "Italia",
    cartel: "/z.jpg",
    proyecciones: [
      { fecha: "2027-01-09", version: "VOSE", cineId: "nassica" },
      { fecha: "2027-01-08", version: "SIN_MARCA", cineId: "nassica" },
      // Dos pases ese día, una sola combinación.
      { fecha: "2027-01-08", version: "VOSE", cineId: "manoteras" },
    ],
  });
});

const conFicha = (titulo: string, enTmdb = "") => ({
  id: "F1", titulo, director: "", fechaEstreno: "",
  ficha: {
    titulo, idioma: "en", tmdbId: 1, manual: false, consultado: "2027-01-01",
    detalles: { titulo: enTmdb, argumento: "Un zorro.", estreno: "2015-11-20", estrenoEnEspana: "2016-02-05", generos: ["Drama", "Familia"] },
  },
});

test("al abrirla se ven sus detalles, y el título del cine solo si es otro", () => {
  const abrir = (titulo: string, enTmdb: string) => detallesDePelicula({ peliculas: [conFicha(titulo, enTmdb)], pases: [] }, "F1");
  expect(abrir("ZORRO (re)", "El zorro")).toEqual({
    argumento: "Un zorro.", ano: "2015", generos: "Drama, Familia", estrenoEnEspana: "2016-02-05", tituloEnElCine: "ZORRO",
  });
  expect(abrir("EL ZORRÓ (re)", "El zorro")?.tituloEnElCine).toBe("");
  expect(abrir("Zorro", "")?.tituloEnElCine).toBe("");
  expect(detallesDePelicula(cartelera, "F1")).toBeNull();
  expect(detallesDePelicula(cartelera, "X")).toBeNull();
});

test("separa la marca de reposición del título", () => {
  const con = (titulo: string, enTmdb?: string) => resumirPeliculas({ peliculas: [conFicha(titulo, enTmdb)], pases: [] })[0];
  expect(con("Zorro (re)")).toMatchObject({ titulo: "Zorro", reposicion: true });
  expect(con("ZORRO (re)", "El Zorro")).toMatchObject({ titulo: "El Zorro", reposicion: true });
  // Solo al final y como marca aparte.
  for (const titulo of ["Zorro (remake)", "Zorro (re) dos", "(re)"]) expect(con(titulo)).toMatchObject({ titulo, reposicion: false });
});

test("agrupa los pases por día y cine, por orden de hora", () => {
  const dias = pasesDePelicula(cartelera, "F1");
  const compacto = dias.map((d) => [d.fecha, ...d.cines.map((c) => `${c.nombre}: ${c.pases.map((p) => p.hora).join(" ")}`)]);
  expect(compacto).toEqual([
    ["2027-01-08", "Manoteras: 18:00 22:00", "Nassica: 20:00"],
    ["2027-01-09", "Nassica: 00:15"],
  ]);
});

test("muestra el formato solo si es especial", () => {
  const formatos = pasesDePelicula(cartelera, "F1").flatMap((d) => d.cines.flatMap((c) => c.pases.map((p) => p.formato)));
  expect(formatos).toEqual(["", "", "", "IMAX 3D"]);
});

test("una película desconocida no tiene pases", () => {
  expect(pasesDePelicula(cartelera, "X")).toEqual([]);
});
