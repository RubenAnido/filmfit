import { useEffect, useRef } from "react";
import { CINES } from "@/data/cines";
import { deMinutos } from "@/data/fechas";
import { inicioMinimoSiguiente } from "@/engine/tiempos";
import { REGLAS_POR_DEFECTO, type NombrePausa, type Perfil } from "@/engine/tipos";
import { MAXIMOS_POR_DIA, MINUTOS_DE_PAUSA, moverCine, PERFILES, type Preferencias } from "@/planes/preferencias";
import { BOTON } from "./estilos";

const NOMBRES = new Map(CINES.map(({ id, nombre }) => [id, nombre]));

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
  const lista = useRef<HTMLOListElement>(null);
  const movido = useRef<{ id: string; paso: -1 | 1 } | null>(null);

  // El foco acompaña al cine movido, para poder seguir moviéndolo con el teclado.
  useEffect(() => {
    if (!movido.current) return;
    const { id, paso } = movido.current;
    movido.current = null;
    const boton = (p: number) => lista.current?.querySelector<HTMLButtonElement>(`[data-mover="${id}:${p}"]`);
    const mismo = boton(paso);
    (mismo?.disabled ? boton(-paso) : mismo)?.focus();
  }, [cines]);

  function mover(id: string, paso: -1 | 1) {
    movido.current = { id, paso };
    cambiar({ ...preferencias, cines: moverCine(cines, id, paso, disponibles) });
  }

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
            <ol ref={lista} aria-labelledby="orden-de-cines" className="mt-2 list-decimal space-y-1 pl-5">
              {visibles.map((id, i) => (
                <li key={id}>
                  <span className="inline-block w-28">{NOMBRES.get(id)}</span>
                  {([-1, 1] as const).map((paso) => (
                    <button
                      key={paso}
                      type="button"
                      data-mover={`${id}:${paso}`}
                      className={`${BOTON} mr-2 text-sm`}
                      aria-label={`${paso === -1 ? "Subir" : "Bajar"} ${NOMBRES.get(id)}, puesto ${i + 1}`}
                      disabled={paso === -1 ? i === 0 : i === visibles.length - 1}
                      onClick={() => mover(id, paso)}
                    >
                      {paso === -1 ? "Subir" : "Bajar"}
                    </button>
                  ))}
                </li>
              ))}
            </ol>
          </div>
        )}

        <fieldset>
          <legend className="font-medium">Margen entre películas en el mismo cine</legend>
          <div className="mt-2 space-y-1">
            {PERFILES.map((opcion) => (
              <label key={opcion} className="flex items-baseline gap-2">
                <input
                  type="radio"
                  name="perfil"
                  checked={perfil === opcion}
                  onChange={() => cambiar({ ...preferencias, perfil: opcion })}
                />
                <span>
                  {TEXTO_PERFIL[opcion].nombre}{" "}
                  <span className="text-sm opacity-70">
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
