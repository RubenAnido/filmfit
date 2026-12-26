import type { DetallesVista, PeliculaVista } from "@/planes/cartelera-vista";
import { formatearDuracion } from "@/planes/linea-de-tiempo";
import { Cartel } from "./cartel";
import { fechaConAno } from "./estilos";
import { Portada } from "./portada";

interface Props {
  pelicula: PeliculaVista;
  /** null mientras se piden o si no hay. */
  detalles: DetallesVista | null;
}

/** Cartel y datos de una película. Lo que no se sabe no se añade. */
export function FichaDePelicula({ pelicula, detalles }: Props) {
  const { id, director, reposicion, duracionMin, paises, cartel } = pelicula;
  const { ano, generos, estrenoEnEspana, tituloEnElCine, argumento } = detalles ?? {};

  return (
    // En el móvil, el argumento va debajo del cartel, a todo el ancho.
    <div className="mt-4 grid grid-cols-[7rem_1fr] gap-x-4 gap-y-3 sm:grid-cols-[11rem_1fr] sm:grid-rows-[auto_1fr] sm:gap-x-5">
      <div className="relative aspect-2/3 self-start overflow-hidden rounded-lg sm:row-span-2">
        <Portada id={id} director="" />
        {cartel && <Cartel cartel={cartel} urgente />}
      </div>
      <div className="space-y-1 text-sm">
        <p>{[reposicion && "Reposición", ano, formatearDuracion(duracionMin), paises].filter(Boolean).join(" · ")}</p>
        {generos && <p>{generos}</p>}
        {director && <Dato nombre="Dirección" valor={director} />}
        {estrenoEnEspana && <Dato nombre="Estreno en España" valor={fechaConAno(estrenoEnEspana)} />}
        {tituloEnElCine && <Dato nombre="En Cinesa" valor={tituloEnElCine} />}
      </div>
      {argumento && <p className="col-span-2 leading-relaxed sm:col-span-1 sm:col-start-2">{argumento}</p>}
    </div>
  );
}

function Dato({ nombre, valor }: { nombre: string; valor: string }) {
  return (
    <p>
      <span className="opacity-70">{nombre}:</span> {valor}
    </p>
  );
}
