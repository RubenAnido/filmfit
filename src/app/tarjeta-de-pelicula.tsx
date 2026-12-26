import { memo } from "react";
import type { Origen } from "@/acceso/cartelera-permitida";
import type { Marca } from "@/engine/tipos";
import type { PeliculaVista } from "@/planes/cartelera-vista";
import { disponibilidad, filtrarDias, type Filtros } from "@/planes/filtros";
import { formatearDuracion } from "@/planes/linea-de-tiempo";
import { etiquetaDeVersion } from "@/planes/versiones";
import { pedirPelicula } from "./acciones";
import { Cartel } from "./cartel";
import { FichaDePelicula } from "./ficha-de-pelicula";
import { Portada } from "./portada";
import { TablaDePases } from "./tabla-de-pases";
import { useAlAbrir } from "./use-al-abrir";
import { Ventana } from "./ventana";

const OPCIONES: { valor: Marca; texto: string; activo: string }[] = [
  { valor: "me-apetece", texto: "Quizás", activo: "border-sky-700 bg-sky-700 text-white" },
  { valor: "imprescindible", texto: "Sí o sí", activo: "border-emerald-700 bg-emerald-700 text-white" },
];

const LISTA = new Intl.ListFormat("es", { type: "conjunction" });

interface Props {
  origen: Origen;
  pelicula: PeliculaVista;
  filtros: Filtros;
  /** Día que se muestra; null son todos. */
  fecha: string | null;
  marca: Marca | null;
  limiteAlcanzado: boolean;
  marcar: (id: string, marca: Marca | null) => void;
  /** Si se ve al abrir la página: su cartel se pide cuanto antes. */
  aLaVista: boolean;
}

export const TarjetaDePelicula = memo(function TarjetaDePelicula({
  origen,
  pelicula,
  filtros,
  fecha,
  marca,
  limiteAlcanzado,
  marcar,
  aLaVista,
}: Props) {
  const { id, titulo, reposicion, director, duracionMin, paises, cartel } = pelicula;
  const { versiones } = disponibilidad(pelicula, filtros, fecha);
  // Lo que no se sabe no se añade.
  const datos = [
    reposicion && "Reposición",
    paises,
    formatearDuracion(duracionMin),
    LISTA.format(versiones.map(etiquetaDeVersion).filter(Boolean)),
  ].filter(Boolean);
  const ventana = useAlAbrir(() => pedirPelicula(origen, id));

  return (
    <li className="flex flex-col" data-pelicula={id}>
      <div className="relative aspect-2/3 overflow-hidden rounded-lg">
        {/* Atajo para el ratón: con el teclado y los lectores de pantalla se usa el título. */}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={ventana.alternar}
          className="absolute inset-0 h-full w-full cursor-pointer"
        >
          {/* Debajo del cartel: se ve si no hay, mientras llega o si TMDB falla. */}
          <Portada id={id} director={director} />
          {cartel && <Cartel cartel={cartel} urgente={aLaVista} />}
        </button>
        {/* Fuera del botón, para que lo lean los lectores de pantalla. Los clics pasan a la imagen. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/70 p-2 text-white backdrop-blur-sm sm:p-3">
          <h3 className="leading-snug font-semibold sm:text-lg sm:leading-snug">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={ventana.alternar}
              className="block w-full rounded-sm text-left outline-offset-2 outline-white focus-visible:outline-2"
            >
              <span className="line-clamp-2 break-words">{titulo}</span>
            </button>
          </h3>
          <p className="mt-0.5 text-xs sm:text-sm">{datos.join(" · ")}</p>
        </div>
      </div>

      <div role="group" aria-label={`Marcar ${titulo}`} className="mt-2 grid grid-cols-2 gap-1.5 text-sm">
        {OPCIONES.map(({ valor, texto, activo }) => (
          <button
            key={valor}
            type="button"
            aria-pressed={marca === valor}
            disabled={!marca && limiteAlcanzado}
            onClick={() => marcar(id, marca === valor ? null : valor)}
            className={`rounded border py-1.5 disabled:opacity-50 ${
              marca === valor ? `font-medium ${activo}` : "border-current/30 hover:bg-current/10"
            }`}
          >
            {texto}
          </button>
        ))}
      </div>

      {ventana.abierto && (
        <Ventana titulo={titulo} cerrar={ventana.alternar}>
          <FichaDePelicula pelicula={pelicula} detalles={ventana.datos?.detalles ?? null} />
          <h3 className="mt-5 font-semibold">Pases que cumplen tus filtros</h3>
          <div aria-live="polite">
            <TablaDePases
              cargando={ventana.cargando}
              error={ventana.error}
              dias={ventana.datos && filtrarDias(ventana.datos.dias, filtros, fecha)}
            />
          </div>
        </Ventana>
      )}
    </li>
  );
});
