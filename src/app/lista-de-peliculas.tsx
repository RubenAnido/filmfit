import type { Marca } from "@/engine/tipos";
import type { PeliculaVista } from "@/planes/cartelera-vista";
import { formatearDuracion } from "@/planes/linea-de-tiempo";
import { MAXIMO_MARCADAS } from "@/planes/tipos";
import { pedirPases } from "./acciones";
import { BOTON } from "./estilos";
import { TablaDePases } from "./tabla-de-pases";
import { usePasesAlAbrir } from "./use-pases-al-abrir";

interface Props {
  peliculas: PeliculaVista[];
  marcas: Record<string, Marca>;
  marcar: (id: string, marca: Marca | null) => void;
  quitarTodas: () => void;
}

const OPCIONES: { valor: Marca | null; texto: string }[] = [
  { valor: null, texto: "No" },
  { valor: "me-apetece", texto: "Me apetece" },
  { valor: "imprescindible", texto: "Imprescindible" },
];

export function ListaDePeliculas({ peliculas, marcas, marcar, quitarTodas }: Props) {
  const marcadas = Object.keys(marcas).length;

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
      <ul className="mt-3 divide-y divide-current/15">
        {peliculas.map((pelicula) => (
          <Pelicula
            key={pelicula.id}
            pelicula={pelicula}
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
  pelicula: PeliculaVista;
  marca: Marca | null;
  limiteAlcanzado: boolean;
  marcar: (id: string, marca: Marca | null) => void;
}

function Pelicula({ pelicula, marca, limiteAlcanzado, marcar }: PropsDePelicula) {
  const { id, titulo, director, duracionMin, versiones, cines } = pelicula;
  const pases = usePasesAlAbrir(() => pedirPases(id));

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
          {formatearDuracion(duracionMin)} · {versiones.join(" y ")} · {cines === 1 ? "1 cine" : `${cines} cines`} ·{" "}
        </span>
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
      </p>
      <div id={`pases-${id}`} hidden={!pases.abierto} aria-live="polite">
        <TablaDePases {...pases} />
      </div>
    </li>
  );
}
