import { cargarDemo } from "@/data/demo";
import { deMinutos } from "@/data/fechas";
import { sinDobladas } from "@/planes/obtener-planes";
import { Planificador } from "./planificador";

export default function Home() {
  const { peliculas, pases } = sinDobladas(cargarDemo());
  const inicios = pases.map((pase) => pase.inicio);

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-3xl font-semibold">FilmFit</h1>
      <p className="mt-2 opacity-80">Planes de cine a partir de tus huecos libres. Los datos son ficticios.</p>
      <Planificador
        peliculas={peliculas.map(({ id, titulo, director }) => ({ id, titulo, director }))}
        primeraFecha={deMinutos(Math.min(...inicios)).fecha}
        ultimaFecha={deMinutos(Math.max(...inicios)).fecha}
      />
    </main>
  );
}
