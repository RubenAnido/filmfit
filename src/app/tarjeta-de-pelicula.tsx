import type { Origen } from "@/acceso/cartelera-permitida";
import type { Marca } from "@/engine/tipos";
import type { PeliculaVista } from "@/planes/cartelera-vista";
import { disponibilidad, filtrarDias, type Filtros } from "@/planes/filtros";
import { formatearDuracion } from "@/planes/linea-de-tiempo";
import { etiquetaDeVersion } from "@/planes/versiones";
import { pedirPases } from "./acciones";
import { Cartel } from "./cartel";
import { Portada } from "./portada";
import { TablaDePases } from "./tabla-de-pases";
import { usePasesAlAbrir } from "./use-pases-al-abrir";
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
}

export function TarjetaDePelicula({ origen, pelicula, filtros, fecha, marca, limiteAlcanzado, marcar }: Props) {
  const { id, titulo, reposicion, director, duracionMin, paises, cartel } = pelicula;
  const { versiones } = disponibilidad(pelicula, filtros, fecha);
  // Lo que no se sabe no se añade.
  const datos = [
    reposicion && "Reposición",
    paises,
    formatearDuracion(duracionMin),
    LISTA.format(versiones.map(etiquetaDeVersion).filter(Boolean)),
  ].filter(Boolean);
  const pases = usePasesAlAbrir(() => pedirPases(origen, id));

  return (
    <li className="flex flex-col" data-pelicula={id}>
      <div className="relative aspect-2/3 overflow-hidden rounded-lg">
        {/* Atajo para el ratón: con el teclado y los lectores de pantalla se usa «Ver pases». */}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={pases.alternar}
          className="absolute inset-0 h-full w-full cursor-pointer"
        >
          {/* Debajo del cartel: se ve si no hay, mientras llega o si TMDB falla. */}
          <Portada id={id} director={director} />
          {cartel && <Cartel cartel={cartel} />}
        </button>
        {/* Fuera del botón, para que lo lean los lectores de pantalla. Los clics pasan a la imagen. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/70 p-2 text-white backdrop-blur-sm sm:p-3">
          <h3 className="line-clamp-2 leading-snug font-semibold break-words sm:text-lg sm:leading-snug">{titulo}</h3>
          <p className="mt-0.5 text-xs sm:text-sm">{datos.join(" · ")}</p>
        </div>
      </div>

      <p className="mt-2 mb-2 text-sm">
        <button
          type="button"
          className="underline underline-offset-2"
          aria-haspopup="dialog"
          aria-label={`Ver pases de ${titulo}`}
          onClick={pases.alternar}
        >
          Ver pases
        </button>
      </p>

      {/* Abajo del todo: quedan alineados aunque un título ocupe más líneas. */}
      <div role="group" aria-label={`Marcar ${titulo}`} className="mt-auto grid grid-cols-2 gap-1.5 text-sm">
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

      {pases.abierto && (
        <Ventana titulo={titulo} cerrar={pases.alternar}>
          <p className="text-sm opacity-70">
            {director && `${director} · `}
            {reposicion && "Reposición · "}
            {paises && `${paises} · `}
            {formatearDuracion(duracionMin)} · Pases que cumplen tus filtros
          </p>
          <div aria-live="polite">
            <TablaDePases {...pases} dias={pases.dias && filtrarDias(pases.dias, filtros, fecha)} />
          </div>
        </Ventana>
      )}
    </li>
  );
}
