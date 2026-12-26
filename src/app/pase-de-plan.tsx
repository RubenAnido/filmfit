import { useId } from "react";
import type { Origen } from "@/acceso/cartelera-permitida";
import type { PaseAjustado } from "@/planes/ajustes";
import { filtrarDias, type Filtros } from "@/planes/filtros";
import type { HuecoSolicitado, PaseVista } from "@/planes/tipos";
import { pedirAlternativas } from "./acciones";
import { TablaDePases } from "./tabla-de-pases";
import { useAlAbrir } from "./use-al-abrir";

/** Lo que necesita cada pase de un plan para poder ajustarlo. */
export interface ControlDeAjustes {
  origen: Origen;
  fijados: ReadonlySet<string>;
  huecos: HuecoSolicitado[];
  filtros: Filtros;
  fijar: (pase: PaseAjustado) => void;
  quitar: (pase: PaseAjustado) => void;
  soltar: (paseId: string) => void;
}

const ACCION = "underline underline-offset-2";

export function PaseDePlan({ pase, control }: { pase: PaseVista; control: ControlDeAjustes }) {
  const panel = useId();
  const pases = useAlAbrir(() => pedirAlternativas(control.origen, pase.peliculaId, control.huecos));
  const { id, peliculaId, titulo, cine, fecha, inicio } = pase;
  const ajustado: PaseAjustado = { id, peliculaId, titulo, cine, fecha, hora: inicio };
  const fijado = control.fijados.has(id);
  const cual = `${titulo}, ${inicio}`;

  return (
    <li>
      <div className="flex flex-wrap items-baseline gap-x-4">
        <span>
          <span className="font-medium tabular-nums">{inicio}</span> {titulo}{" "}
          <span className="opacity-70">{cine}</span>
          {fijado && <strong className="ml-2 font-semibold">Fijado</strong>}
        </span>
        <span className="flex gap-x-4">
          {fijado ? (
            <button type="button" className={ACCION} aria-label={`Soltar ${cual}`} onClick={() => control.soltar(id)}>
              Soltar
            </button>
          ) : (
            <button type="button" className={ACCION} aria-label={`Fijar ${cual}`} onClick={() => control.fijar(ajustado)}>
              Fijar
            </button>
          )}
          <button
            type="button"
            className={ACCION}
            aria-label={`Cambiar ${cual}`}
            aria-expanded={pases.abierto}
            aria-controls={panel}
            onClick={pases.alternar}
          >
            Cambiar
          </button>
          <button type="button" className={ACCION} aria-label={`Quitar ${cual}`} onClick={() => control.quitar(ajustado)}>
            Quitar
          </button>
        </span>
      </div>
      <div id={panel} hidden={!pases.abierto}>
        {pases.datos && (
          <p className="mt-2 opacity-70">Pases que caben en tu disponibilidad y cumplen tus filtros. El que elijas quedará fijado.</p>
        )}
        <TablaDePases
          cargando={pases.cargando}
          error={pases.error}
          dias={pases.datos && filtrarDias(pases.datos, control.filtros)}
          actual={id}
          alElegir={(elegido) => control.fijar({ ...elegido, peliculaId, titulo })}
        />
      </div>
    </li>
  );
}
