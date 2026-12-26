import { CINES } from "@/data/cines";
import type { Version } from "@/data/horarios";
import { alternar, VERSIONES, type Filtros } from "@/planes/filtros";
import { CAMPO, fechaLarga } from "./estilos";

const NOMBRE_VERSION: Record<Version, string> = {
  VOSE: "VOSE",
  ESPAÑOLA: "Española",
  CASTELLANO: "Castellano, sin confirmar",
  DOBLADA: "Doblada",
};
const NOMBRES_DE_CINES = new Map(CINES.map(({ id, nombre }) => [id, nombre]));

interface Props {
  filtros: Filtros;
  /** Idiomas y cines con pases: los únicos que se ofrecen. */
  disponibles: Filtros;
  cambiar: (nuevos: Filtros) => void;
  /** Días con pases. */
  fechas: string[];
  /** Día elegido; null son todos. */
  fecha: string | null;
  cambiarFecha: (fecha: string | null) => void;
}

export function TusFiltros({ filtros, disponibles, cambiar, fechas, fecha, cambiarFecha }: Props) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold">Filtros</h2>
      <p className="mt-1 text-sm opacity-70">
        Idioma y cine se aplican a la lista y a los planes, y se guardan en este navegador. El día solo afecta a la
        lista: los días de los planes son los de tu disponibilidad.
      </p>
      <div className="mt-3 space-y-2">
        <Casillas
          titulo="Idioma"
          todos={VERSIONES}
          visibles={disponibles.versiones}
          activos={filtros.versiones}
          nombre={(version) => NOMBRE_VERSION[version]}
          cambiar={(versiones) => cambiar({ ...filtros, versiones })}
        />
        <Casillas
          titulo="Cine"
          todos={CINES.map((cine) => cine.id)}
          visibles={disponibles.cines}
          activos={filtros.cines}
          nombre={(id) => NOMBRES_DE_CINES.get(id) ?? id}
          cambiar={(cines) => cambiar({ ...filtros, cines })}
        />
        <label className="flex items-center">
          <span className="w-16 font-medium">Día</span>
          <select className={CAMPO} value={fecha ?? ""} onChange={(e) => cambiarFecha(e.target.value || null)}>
            <option value="">Todos los días</option>
            {fechas.map((dia) => (
              <option key={dia} value={dia}>
                {fechaLarga(dia)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {disponibles.versiones.includes("CASTELLANO") && (
        <p className="mt-2 text-sm opacity-70">
          «Castellano, sin confirmar» puede ser cine español o doblado: no se conoce su idioma original.
        </p>
      )}
    </section>
  );
}

interface PropsDeCasillas<T extends string> {
  titulo: string;
  todos: T[];
  /** Los ocultos conservan lo elegido, para cuando vuelvan a tener pases. */
  visibles: T[];
  activos: T[];
  nombre: (valor: T) => string;
  cambiar: (activos: T[]) => void;
}

function Casillas<T extends string>({ titulo, todos, visibles, activos, nombre, cambiar }: PropsDeCasillas<T>) {
  const activosVisibles = visibles.filter((valor) => activos.includes(valor)).length;
  return (
    <fieldset className="flex flex-wrap items-center gap-x-5 gap-y-1">
      <legend className="float-left w-16 font-medium">{titulo}</legend>
      {visibles.map((valor) => {
        const activo = activos.includes(valor);
        return (
          <label key={valor} className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={activo}
              // Siempre queda uno: sin ninguno no habría nada que mostrar.
              disabled={activo && activosVisibles === 1}
              onChange={() => cambiar(alternar(activos, valor, todos))}
            />
            {nombre(valor)}
          </label>
        );
      })}
    </fieldset>
  );
}
