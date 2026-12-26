import type { Minutos } from "@/engine/tipos";
import {
  cambiarDia,
  esDeMadrugada,
  HORAS_ELEGIBLES,
  moverTirador,
  PASO,
  seSolapa,
  siguienteFranja,
  textoHora,
  type Franja,
} from "@/planes/franjas";
import { situar } from "@/planes/linea-de-tiempo";
import type { Tramo } from "@/planes/tipos";
import { BOTON, CAMPO, fechaLarga } from "./estilos";

export type FranjaConClave = Franja & { clave: number };

interface Props {
  franjas: FranjaConClave[];
  cambiar: (nuevas: FranjaConClave[]) => void;
  /** Días con pases: los únicos que se ofrecen. */
  dias: string[];
  ahora: Minutos;
}

const TIRADORES: { extremo: keyof Tramo; nombre: string }[] = [
  { extremo: "desde", nombre: "Desde" },
  { extremo: "hasta", nombre: "Hasta" },
];
/** Horas que se escriben bajo la barra. */
const REFERENCIAS = [10, 14, 18, 22, 26].map((hora) => hora * 60);

export function TuDisponibilidad({ franjas, cambiar, dias, ahora }: Props) {
  const siguiente = siguienteFranja(franjas, dias, ahora);

  return (
    <section>
      <h2 className="text-xl font-semibold">Tu disponibilidad</h2>
      <ul className="mt-3 space-y-3">
        {franjas.map((franja, i) => {
          const otras = franjas.filter(({ clave }) => clave !== franja.clave);
          return (
            <UnaFranja
              key={franja.clave}
              nombre={franjas.length > 1 ? `franja ${i + 1}` : "franja"}
              franja={franja}
              otras={otras}
              dias={dias}
              ahora={ahora}
              cambiar={(nueva) =>
                cambiar(franjas.map((otra) => (otra.clave === franja.clave ? { ...nueva, clave: franja.clave } : otra)))
              }
              quitar={otras.length > 0 ? () => cambiar(otras) : null}
            />
          );
        })}
      </ul>
      {siguiente && (
        <button
          type="button"
          className={`${BOTON} mt-3`}
          onClick={() => cambiar([...franjas, { ...siguiente, clave: Math.max(...franjas.map((f) => f.clave)) + 1 }])}
        >
          Añadir franja
        </button>
      )}
    </section>
  );
}

interface PropsDeFranja {
  /** Para distinguirla de las demás con un lector de pantalla. */
  nombre: string;
  franja: Franja;
  otras: Franja[];
  dias: string[];
  ahora: Minutos;
  cambiar: (nueva: Franja) => void;
  /** null si es la única. */
  quitar: (() => void) | null;
}

function UnaFranja({ nombre, franja, otras, dias, ahora, cambiar, quitar }: PropsDeFranja) {
  return (
    <li className="rounded border border-current/30 p-3">
      <select
        aria-label={`Día de la ${nombre}`}
        className={`${CAMPO} max-w-full`}
        value={franja.fecha}
        onChange={(e) => cambiar(cambiarDia(franja, e.target.value, otras, ahora))}
      >
        {dias.map((dia) => (
          <option key={dia} value={dia}>
            {fechaLarga(dia)}
          </option>
        ))}
      </select>

      {/* «Quitar» va aquí y no junto al día: con las fechas más largas no cabría. */}
      <div className="mt-2 flex min-h-8 items-center justify-between gap-2">
        <p className="font-medium tabular-nums">
          {textoHora(franja.desde)} – {textoHora(franja.hasta)}
          {esDeMadrugada(franja.hasta) && <span className="text-sm font-normal opacity-70"> del día siguiente</span>}
        </p>
        {quitar && (
          <button type="button" className={`${BOTON} text-sm`} aria-label={`Quitar la ${nombre}`} onClick={quitar}>
            Quitar
          </button>
        )}
      </div>

      {/* Dos controles nativos superpuestos: así funcionan el teclado, el móvil y los lectores de pantalla. */}
      <div className="relative mt-1 h-7">
        <div className="absolute inset-x-3 inset-y-0">
          <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded bg-current/20" />
          <div
            className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded bg-sky-700"
            style={situar(franja, HORAS_ELEGIBLES)}
          />
        </div>
        {TIRADORES.map(({ extremo, nombre: titulo }) => (
          <input
            key={extremo}
            type="range"
            className="tirador"
            aria-label={`${titulo}, ${nombre}`}
            aria-valuetext={`${textoHora(franja[extremo])}${esDeMadrugada(franja[extremo]) ? " del día siguiente" : ""}`}
            min={HORAS_ELEGIBLES.desde}
            max={HORAS_ELEGIBLES.hasta}
            step={PASO}
            value={franja[extremo]}
            onChange={(e) => cambiar(moverTirador(franja, extremo, Number(e.target.value), ahora))}
          />
        ))}
      </div>
      <div className="relative mx-3 h-4 text-xs tabular-nums opacity-70" aria-hidden>
        {REFERENCIAS.map((hora) => (
          <span
            key={hora}
            className="absolute -translate-x-1/2"
            style={{ left: situar({ desde: hora, hasta: hora }, HORAS_ELEGIBLES).left }}
          >
            {textoHora(hora).slice(0, 2)}
          </span>
        ))}
      </div>

      {seSolapa(franja, otras) && (
        <p className="mt-2 text-sm font-medium" role="status">
          Se solapa con otra franja de ese día.
        </p>
      )}
    </li>
  );
}
