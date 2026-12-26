import { CINES } from "@/data/cines";
import { alternar, type Filtros } from "@/planes/filtros";
import { NOMBRE_VERSION, VERSIONES } from "@/planes/versiones";
import { fechaLarga } from "./estilos";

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
    <section>
      <h2 className="text-xl font-semibold">Filtros</h2>
      <p className="mt-1 text-sm opacity-70">
        Idioma y cine se aplican a las películas y a los planes, y se guardan en este navegador.
      </p>
      <div className="mt-3 space-y-4">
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
        <label className="block">
          <span className="font-medium">Día</span>{" "}
          <span className="text-sm opacity-70">solo para la lista de películas</span>
          <select className="desplegable mt-2 w-full" value={fecha ?? ""} onChange={(e) => cambiarFecha(e.target.value || null)}>
            <option value="">Todos los días</option>
            {fechas.map((dia) => (
              <option key={dia} value={dia}>
                {fechaLarga(dia)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {disponibles.versiones.includes("SIN_MARCA") && (
        <p className="mt-2 text-sm opacity-70">
          «Sin identificar» puede ser cine español o doblado: no se conoce el origen de la película.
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
    <fieldset className="flex min-w-0 flex-wrap gap-2">
      <legend className="mb-2 font-medium">{titulo}</legend>
      {visibles.map((valor) => {
        const activo = activos.includes(valor);
        return (
          <label
            key={valor}
            className="relative cursor-pointer rounded-full border border-current/30 px-3 py-1 text-[0.95rem] select-none hover:bg-current/10 has-checked:border-sky-700 has-checked:bg-sky-700 has-checked:text-white has-disabled:cursor-not-allowed has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-sky-600"
          >
            {/* Sigue siendo una casilla: funciona con el teclado y los lectores de pantalla. */}
            <input
              type="checkbox"
              className="sr-only"
              checked={activo}
              // Siempre queda uno: sin ninguno no habría nada que mostrar.
              disabled={activo && activosVisibles === 1}
              onChange={() => cambiar(alternar(activos, valor, todos))}
            />
            {activo && <span aria-hidden>✓ </span>}
            {nombre(valor)}
          </label>
        );
      })}
    </fieldset>
  );
}
