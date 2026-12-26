import type { Origen } from "@/acceso/cartelera-permitida";
import type { Marca } from "@/engine/tipos";
import type { PeliculaVista } from "@/planes/cartelera-vista";
import { disponibilidad, filtrarDias, type Filtros } from "@/planes/filtros";
import { formatearDuracion } from "@/planes/linea-de-tiempo";
import { MAXIMO_MARCADAS } from "@/planes/tipos";
import { pedirPases } from "./acciones";
import { BOTON } from "./estilos";
import { TablaDePases } from "./tabla-de-pases";
import { usePasesAlAbrir } from "./use-pases-al-abrir";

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

const OPCIONES: { valor: Marca | null; texto: string }[] = [
  { valor: null, texto: "No" },
  { valor: "me-apetece", texto: "Me apetece" },
  { valor: "imprescindible", texto: "Imprescindible" },
];

const LISTA = new Intl.ListFormat("es", { type: "conjunction" });

export function ListaDePeliculas({ origen, peliculas, filtros, fecha, marcas, marcar, quitarTodas }: Props) {
  const marcadas = Object.keys(marcas).length;
  // Las marcadas se ven siempre: cuentan para el máximo y hay que poder desmarcarlas.
  const visibles = peliculas.filter(
    (pelicula) => marcas[pelicula.id] || disponibilidad(pelicula, filtros, fecha).cines > 0,
  );

  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold">Películas</h2>
      <p className="mt-1 text-sm opacity-70">
        {marcadas} de {MAXIMO_MARCADAS} marcadas como máximo. Las que no marques no entran en los planes. Las
        marcas se guardan en este navegador.
      </p>
      {marcadas > 0 && (
        <button
          type="button"
          className={`${BOTON} mt-2`}
          onClick={() => {
            if (confirm("¿Quitar todas las marcas?")) quitarTodas();
          }}
        >
          Quitar todas las marcas
        </button>
      )}
      <p className="mt-2 text-sm" role="status">
        {visibles.length === peliculas.length
          ? `${peliculas.length} películas.`
          : `${visibles.length} de ${peliculas.length} películas; tus filtros ocultan el resto.`}
      </p>
      <ul className="mt-3 divide-y divide-current/15">
        {visibles.map((pelicula) => (
          <Pelicula
            key={pelicula.id}
            origen={origen}
            pelicula={pelicula}
            filtros={filtros}
            fecha={fecha}
            marca={marcas[pelicula.id] ?? null}
            limiteAlcanzado={marcadas >= MAXIMO_MARCADAS}
            marcar={marcar}
          />
        ))}
      </ul>
    </section>
  );
}

interface PropsDePelicula {
  origen: Origen;
  pelicula: PeliculaVista;
  filtros: Filtros;
  fecha: string | null;
  marca: Marca | null;
  limiteAlcanzado: boolean;
  marcar: (id: string, marca: Marca | null) => void;
}

function Pelicula({ origen, pelicula, filtros, fecha, marca, limiteAlcanzado, marcar }: PropsDePelicula) {
  const { id, titulo, director, duracionMin } = pelicula;
  const { versiones, cines } = disponibilidad(pelicula, filtros, fecha);
  // Si es por el día, los planes sí pueden incluirla: conviene no confundir los dos casos.
  const otrosDias = cines === 0 && disponibilidad(pelicula, filtros, null).cines > 0;
  const pases = usePasesAlAbrir(() => pedirPases(origen, id));

  return (
    <li className="py-2">
      <fieldset className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <legend className="float-left contents">
          <span className="min-w-60 flex-1">
            {titulo} <span className="text-sm opacity-70">{director}</span>
          </span>
        </legend>
        {OPCIONES.map(({ valor, texto }) => (
          <label key={texto} className="flex items-center gap-1.5">
            <input
              type="radio"
              name={`marca-${id}`}
              checked={marca === valor}
              disabled={valor !== null && !marca && limiteAlcanzado}
              onChange={() => marcar(id, valor)}
            />
            {texto}
          </label>
        ))}
      </fieldset>
      <p className="text-sm">
        <span className="opacity-70">
          {formatearDuracion(duracionMin)} ·{" "}
          {cines > 0 && `${LISTA.format(versiones)} · ${cines === 1 ? "1 cine" : `${cines} cines`} · `}
        </span>
        {cines === 0 ? (
          <strong className="font-medium">{otrosDias ? "Sin pases ese día" : "Sin pases con estos filtros"}</strong>
        ) : (
          <button
            type="button"
            className="underline underline-offset-2"
            aria-expanded={pases.abierto}
            aria-controls={`pases-${id}`}
            aria-label={`${pases.abierto ? "Ocultar" : "Ver"} pases de ${titulo}`}
            onClick={pases.alternar}
          >
            {pases.abierto ? "Ocultar pases" : "Ver pases"}
          </button>
        )}
      </p>
      <div id={`pases-${id}`} hidden={!pases.abierto || cines === 0} aria-live="polite">
        <TablaDePases {...pases} dias={pases.dias && filtrarDias(pases.dias, filtros, fecha)} />
      </div>
    </li>
  );
}
