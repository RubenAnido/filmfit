import { useState, useTransition } from "react";
import type { Marca } from "@/engine/tipos";
import type { DiaDePases, PeliculaVista } from "@/planes/cartelera-vista";
import { formatearDuracion } from "@/planes/linea-de-tiempo";
import { MAXIMO_MARCADAS } from "@/planes/tipos";
import { pedirPases } from "./acciones";
import { BOTON, fechaLarga } from "./estilos";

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
  const [abierta, setAbierta] = useState(false);
  const [dias, setDias] = useState<DiaDePases[] | null>(null);
  const [error, setError] = useState(false);
  const [cargando, iniciar] = useTransition();
  const { id, titulo, director, duracionMin, versiones, cines } = pelicula;

  function alternar() {
    setAbierta(!abierta);
    // Los pases se piden una sola vez, al abrir; si falló, se vuelve a intentar.
    if (abierta || dias || cargando) return;
    setError(false);
    iniciar(async () => {
      try {
        setDias(await pedirPases(id));
      } catch {
        setError(true);
      }
    });
  }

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
          aria-expanded={abierta}
          aria-controls={`pases-${id}`}
          aria-label={`${abierta ? "Ocultar" : "Ver"} pases de ${titulo}`}
          onClick={alternar}
        >
          {abierta ? "Ocultar pases" : "Ver pases"}
        </button>
      </p>
      <div id={`pases-${id}`} hidden={!abierta} aria-live="polite">
        {cargando && <p className="mt-2 text-sm opacity-70">Cargando pases…</p>}
        {error && <p className="mt-2 text-sm">No se han podido cargar los pases. Ciérralos y vuelve a abrirlos.</p>}
        {dias && <Pases dias={dias} />}
      </div>
    </li>
  );
}

function Pases({ dias }: { dias: DiaDePases[] }) {
  return (
    <div className="mt-2 mb-3 space-y-3 border-l-2 border-current/20 pl-4 text-sm">
      {dias.map((dia) => (
        <section key={dia.fecha}>
          <h3 className="font-medium first-letter:uppercase">{fechaLarga(dia.fecha)}</h3>
          <dl className="mt-1 space-y-1">
            {dia.cines.map((cine) => (
              <div key={cine.nombre} className="flex flex-wrap gap-x-4 sm:flex-nowrap">
                <dt className="w-32 shrink-0 opacity-70">{cine.nombre}</dt>
                <dd>
                  <ul className="flex flex-wrap gap-x-4 gap-y-1">
                    {cine.pases.map((pase) => (
                      <li key={pase.id} className="whitespace-nowrap">
                        <span className="font-medium tabular-nums">{pase.hora}</span>{" "}
                        <span className="opacity-70">
                          {pase.version}
                          {pase.formato && ` ${pase.formato}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
