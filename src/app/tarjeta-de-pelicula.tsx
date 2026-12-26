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
  /** Hay otras marcadas y esta no. */
  atenuada: boolean;
  limiteAlcanzado: boolean;
  marcar: (id: string, marca: Marca | null) => void;
}

export function TarjetaDePelicula({ origen, pelicula, filtros, fecha, marca, atenuada, limiteAlcanzado, marcar }: Props) {
  const { id, titulo, director, duracionMin, paises, cartel } = pelicula;
  const { versiones, cines } = disponibilidad(pelicula, filtros, fecha);
  // Lo que no se sabe no se añade.
  const datos = [
    paises,
    formatearDuracion(duracionMin),
    LISTA.format(versiones.map(etiquetaDeVersion).filter(Boolean)),
  ].filter(Boolean);
  // Si es por el día, los planes sí pueden incluirla: conviene no confundir los dos casos.
  const otrosDias = cines === 0 && disponibilidad(pelicula, filtros, null).cines > 0;
  const pases = usePasesAlAbrir(() => pedirPases(origen, id));

  return (
    <li className="group flex flex-col" data-pelicula={id}>
      <div className="relative aspect-2/3 overflow-hidden rounded-lg bg-neutral-700">
        {/* Atajo para el ratón: con el teclado y los lectores de pantalla se usa «Ver pases». */}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          disabled={cines === 0}
          onClick={pases.alternar}
          className={`absolute inset-0 h-full w-full transition enabled:cursor-pointer ${
            atenuada ? "opacity-50 grayscale group-focus-within:opacity-100 group-focus-within:grayscale-0 group-hover:opacity-100 group-hover:grayscale-0" : ""
          }`}
        >
          {/* Debajo del cartel: se ve si no hay, mientras llega o si TMDB falla. */}
          <Portada id={id} director={director} />
          {cartel && <Cartel cartel={cartel} />}
        </button>
        {/* Fuera del botón: no se atenúa y los lectores de pantalla lo leen. Los clics pasan a la imagen. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/70 p-2 text-white backdrop-blur-sm sm:p-3">
          <h3 className="line-clamp-3 leading-snug font-semibold break-words sm:text-lg sm:leading-snug">{titulo}</h3>
          <p className="mt-0.5 text-xs sm:text-sm">{datos.join(" · ")}</p>
        </div>
      </div>

      <p className="mt-2 mb-2 text-sm">
        {cines === 0 ? (
          <strong className="font-medium">{otrosDias ? "Sin pases ese día" : "Sin pases con estos filtros"}</strong>
        ) : (
          <button
            type="button"
            className="underline underline-offset-2"
            aria-haspopup="dialog"
            aria-label={`Ver pases de ${titulo}`}
            onClick={pases.alternar}
          >
            Ver pases
          </button>
        )}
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
