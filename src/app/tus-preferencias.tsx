import { deMinutos } from "@/data/fechas";
import { inicioMinimoSiguiente } from "@/engine/tiempos";
import { REGLAS_POR_DEFECTO, type NombrePausa, type Perfil } from "@/engine/tipos";
import { MAXIMOS_POR_DIA, MINUTOS_DE_PAUSA, PERFILES, type Preferencias } from "@/planes/preferencias";
import { OrdenDeCines } from "./orden-de-cines";

const TEXTO_PERFIL: Record<Perfil, { nombre: string; explicacion: string }> = {
  arriesgado: { nombre: "Arriesgado", explicacion: "sin los 5 minutos de descanso" },
  relajado: { nombre: "Relajado", explicacion: "con 5 minutos de descanso" },
  "muy-relajado": { nombre: "Muy relajado", explicacion: "con 25 minutos entre películas" },
};

const TEXTO_PAUSA: Record<NombrePausa, string> = { comida: "Pausa para comer", cena: "Pausa para cenar" };

/** Primera hora válida tras el ejemplo, calculada por el motor para que nunca se contradigan. */
function ejemplo(perfil: Perfil): string {
  const pase = { id: "", peliculaId: "", cineId: "", inicio: 18 * 60, duracion: 120 };
  return deMinutos(inicioMinimoSiguiente(pase, "", perfil)).hora;
}

interface Props {
  preferencias: Preferencias;
  /** Cines con pases: los únicos que se muestran. */
  disponibles: string[];
  cambiar: (nuevas: Preferencias) => void;
}

export function TusPreferencias({ preferencias, disponibles, cambiar }: Props) {
  const { cines, perfil, maximoPorDia, pausas } = preferencias;
  const visibles = cines.filter((id) => disponibles.includes(id));

  return (
    <details>
      <summary className="cursor-pointer">
        <h2 className="inline text-xl font-semibold">Preferencias</h2>
      </summary>
      <p className="mt-1 text-sm opacity-70">Se guardan en este navegador.</p>

      <div className="mt-3 space-y-6">
        {/* Con un solo cine no hay nada que ordenar. */}
        {visibles.length > 1 && (
          <div>
            <h3 className="font-medium" id="orden-de-cines">
              Tus cines, de más a menos favorito
            </h3>
            <OrdenDeCines
              cines={cines}
              disponibles={disponibles}
              cambiar={(nuevos) => cambiar({ ...preferencias, cines: nuevos })}
            />
          </div>
        )}

        <fieldset>
          <legend className="font-medium">Margen entre películas en el mismo cine</legend>
          <div className="mt-2 space-y-1.5">
            {PERFILES.map((opcion) => (
              <label
                key={opcion}
                className="flex cursor-pointer gap-3 rounded-lg border border-current/30 px-3 py-2 hover:bg-current/5 has-checked:border-sky-700 has-checked:bg-sky-700/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-sky-600"
              >
                <input
                  type="radio"
                  // Al elegirlo, el borde se ensancha y deja el punto en el centro.
                  className="mt-0.5 size-5 shrink-0 cursor-pointer appearance-none rounded-full border-2 border-current/40 outline-none checked:border-[6px] checked:border-sky-700"
                  name="perfil"
                  checked={perfil === opcion}
                  onChange={() => cambiar({ ...preferencias, perfil: opcion })}
                />
                <span>
                  <span className="font-medium">{TEXTO_PERFIL[opcion].nombre}</span>
                  <span className="block text-sm opacity-70">
                    {TEXTO_PERFIL[opcion].explicacion}; siguiente pase desde las {ejemplo(opcion)}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-sm opacity-70">
            Ejemplo tras una película de 2 horas a las 18:00. Para cambiar de cine se dejan siempre 2 horas.
          </p>
        </fieldset>
      </div>

      <div className="mt-6 space-y-3">
        <label className="flex items-center justify-between gap-2">
          Películas al día como máximo
          <select
            className="desplegable"
            value={maximoPorDia}
            onChange={(e) => cambiar({ ...preferencias, maximoPorDia: Number(e.target.value) })}
          >
            {MAXIMOS_POR_DIA.map((maximo) => (
              <option key={maximo}>{maximo}</option>
            ))}
          </select>
        </label>
        {REGLAS_POR_DEFECTO.pausas.map(({ nombre }) => (
          <label key={nombre} className="flex items-center justify-between gap-2">
            {TEXTO_PAUSA[nombre]}
            <select
              className="desplegable"
              value={pausas[nombre]}
              onChange={(e) => cambiar({ ...preferencias, pausas: { ...pausas, [nombre]: Number(e.target.value) } })}
            >
              {MINUTOS_DE_PAUSA.map((minutos) => (
                <option key={minutos} value={minutos}>
                  {minutos === 0 ? "Sin pausa" : `${minutos} minutos`}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p className="mt-2 text-sm opacity-70">
        {REGLAS_POR_DEFECTO.pausas
          .map(({ nombre, desde, hasta }) => `La ${nombre} se reserva entre las ${deMinutos(desde).hora} y las ${deMinutos(hasta).hora}`)
          .join(". ")}
        . Solo cuenta si ves una película antes y otra después.
      </p>
    </details>
  );
}
