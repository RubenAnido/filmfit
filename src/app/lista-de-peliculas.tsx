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

export function ListaDePeliculas({ origen, peliculas, filtros, fecha, marcas, marcar, quitarTodas }: Props) {
  const marcadas = Object.keys(marcas).length;
  // Las marcadas se ven siempre: cuentan para el máximo y hay que poder desmarcarlas.
  const visibles = peliculas.filter(
    (pelicula) => marcas[pelicula.id] || disponibilidad(pelicula, filtros, fecha).cines > 0,
  );

  return (
    <section>
      <h2 className="sr-only">Películas</h2>
      <p className="text-sm opacity-70">
        Marca «Sí o sí» las que no te quieres perder y «Quizás» las que verías si encajan. Las demás no entran en los
        planes. Pulsa otra vez para desmarcar.
      </p>
      <div className="mt-2 flex min-h-9 flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <p role="status">
          {visibles.length === peliculas.length
            ? `${peliculas.length} películas`
            : `${visibles.length} de ${peliculas.length} películas; tus filtros ocultan el resto`}
          {` · ${marcadas} de ${MAXIMO_MARCADAS} marcadas como máximo`}
        </p>
        {marcadas > 0 && (
          <button
            type="button"
            className={BOTON}
            onClick={() => {
              if (confirm("¿Quitar todas las marcas?")) quitarTodas();
            }}
          >
            Quitar todas las marcas
          </button>
        )}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {visibles.map((pelicula) => (
          <TarjetaDePelicula
            key={pelicula.id}
            origen={origen}
            pelicula={pelicula}
            filtros={filtros}
            fecha={fecha}
            marca={marcas[pelicula.id] ?? null}
            atenuada={marcadas > 0 && !marcas[pelicula.id]}
            limiteAlcanzado={marcadas >= MAXIMO_MARCADAS}
            marcar={marcar}
          />
        ))}
      </ul>
    </section>
  );
}
