import { memo } from "react";
import type { Origen } from "@/acceso/cartelera-permitida";
import type { Marca } from "@/engine/tipos";
import type { PeliculaVista } from "@/planes/cartelera-vista";
import { disponibilidad, type Filtros } from "@/planes/filtros";
import { MAXIMO_MARCADAS } from "@/planes/tipos";
import { BOTON } from "./estilos";
import { TarjetaDePelicula } from "./tarjeta-de-pelicula";

interface Props {
  origen: Origen;
  peliculas: PeliculaVista[];
  filtros: Filtros;
  /** Día que se muestra; null son todos. */
  fecha: string | null;
  marcas: Record<string, Marca>;
  marcar: (id: string, marca: Marca | null) => void;
  quitarTodas: () => void;
}

/** Carteles que suelen verse sin desplazar la página. */
const A_LA_VISTA = 4;

export const ListaDePeliculas = memo(function ListaDePeliculas({ origen, peliculas, filtros, fecha, marcas, marcar, quitarTodas }: Props) {
  const marcadas = Object.keys(marcas).length;
  const visibles = peliculas.filter((pelicula) => disponibilidad(pelicula, filtros, fecha).cines > 0);
  // Siguen contando para el máximo: se avisa para que la cuenta se entienda.
  const ocultas = marcadas - visibles.filter(({ id }) => marcas[id]).length;

  return (
    <section>
      <h2 className="sr-only">Películas</h2>
      <p className="text-sm opacity-70">
        Marca «Sí o sí» las que no te quieres perder y «Quizás» las que verías si encajan. Las demás no entran en los
        planes. Pulsa otra vez para desmarcar. En el cartel o el título tienes sus datos y sus pases.
      </p>
      <div className="mt-2 flex min-h-9 flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <p role="status">
          {visibles.length === peliculas.length
            ? `${peliculas.length} películas`
            : `${visibles.length} de ${peliculas.length} películas; tus filtros ocultan el resto`}
          {` · ${marcadas} de ${MAXIMO_MARCADAS} marcadas como máximo`}
          {ocultas > 0 && ` (${ocultas === 1 ? "1 oculta" : `${ocultas} ocultas`} por los filtros)`}
        </p>
        {marcadas > 0 && (
          <button
            type="button"
            className={BOTON}
            onClick={quitarTodas}
          >
            Quitar todas las marcas
          </button>
        )}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {visibles.map((pelicula, i) => (
          <TarjetaDePelicula
            key={pelicula.id}
            origen={origen}
            pelicula={pelicula}
            filtros={filtros}
            fecha={fecha}
            marca={marcas[pelicula.id] ?? null}
            limiteAlcanzado={marcadas >= MAXIMO_MARCADAS}
            marcar={marcar}
            aLaVista={i < A_LA_VISTA}
          />
        ))}
      </ul>
    </section>
  );
});
