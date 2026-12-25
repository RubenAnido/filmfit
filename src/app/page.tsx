import { cargarCartelera } from "@/data/cartelera";
import { deMinutos } from "@/data/fechas";
import { resumirPeliculas } from "@/planes/cartelera-vista";
import { sinDobladas } from "@/planes/obtener-planes";
import { Planificador } from "./planificador";

const FORMATO_FECHA = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Madrid",
});

export default function Home() {
  const { cartelera, datosReales } = cargarCartelera();
  const visible = sinDobladas(cartelera);
  const inicios = visible.pases.map((pase) => pase.inicio);

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-3xl font-semibold">FilmFit</h1>
      <p className="mt-2 opacity-80">
        Planes de cine a partir de tus huecos libres.{" "}
        {datosReales
          ? `Cartelera real, recogida el ${FORMATO_FECHA.format(datosReales)}.`
          : "Los datos son ficticios."}
      </p>
      <Planificador
        peliculas={resumirPeliculas(visible)}
        primeraFecha={deMinutos(Math.min(...inicios)).fecha}
        ultimaFecha={deMinutos(Math.max(...inicios)).fecha}
      />
    </main>
  );
}
