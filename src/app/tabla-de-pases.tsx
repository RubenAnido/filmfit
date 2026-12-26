import type { DiaDePases } from "@/planes/cartelera-vista";
import { etiquetaDeVersion } from "@/planes/versiones";
import { fechaLarga } from "./estilos";
import { VolverAEntrar } from "./sesion";
import type { ErrorDePases } from "./use-pases-al-abrir";

export interface PaseElegido {
  id: string;
  cine: string;
  fecha: string;
  hora: string;
}

interface Props {
  dias: DiaDePases[] | null;
  cargando: boolean;
  error: ErrorDePases | null;
  /** Si se indica, cada pase es un botón. */
  alElegir?: (pase: PaseElegido) => void;
  /** Pase que ya está en el plan: no se puede elegir. */
  actual?: string;
}

/** Pases de una película por día y cine. */
export function TablaDePases({ dias, cargando, error, alElegir, actual }: Props) {
  if (cargando) return <p className="mt-2 text-sm opacity-70">Cargando pases…</p>;
  if (error === "sesion-caducada") {
    return (
      <p className="mt-2 text-sm">
        Tu sesión ha caducado. <VolverAEntrar />
      </p>
    );
  }
  if (error === "retirados") {
    return <p className="mt-2 text-sm">Estos horarios ya no están disponibles. Recarga la página.</p>;
  }
  if (error) return <p className="mt-2 text-sm">No se han podido cargar los pases. Ciérralos y vuelve a abrirlos.</p>;
  if (!dias) return null;

  return (
    <div className="mt-2 mb-3 space-y-3 border-l-2 border-current/20 pl-4 text-sm">
      {dias.map((dia) => (
        <section key={dia.fecha}>
          <p className="font-medium first-letter:uppercase">{fechaLarga(dia.fecha)}</p>
          <dl className="mt-1 space-y-1">
            {dia.cines.map((cine) => (
              <div key={cine.nombre} className="flex flex-wrap gap-x-4 sm:flex-nowrap">
                <dt className="w-32 shrink-0 opacity-70">{cine.nombre}</dt>
                <dd>
                  <ul className="flex flex-wrap gap-x-4 gap-y-1">
                    {cine.pases.map((pase) => {
                      const texto = (
                        <>
                          <span className="font-medium tabular-nums">{pase.hora}</span>{" "}
                          <span className="opacity-70">
                            {[etiquetaDeVersion(pase.version), pase.formato].filter(Boolean).join(" ")}
                          </span>
                        </>
                      );
                      return (
                        <li key={pase.id} className="whitespace-nowrap">
                          {alElegir && pase.id !== actual ? (
                            <button
                              type="button"
                              className="rounded border border-current/30 px-2 hover:bg-current/10"
                              onClick={() =>
                                alElegir({ id: pase.id, cine: cine.nombre, fecha: dia.fecha, hora: pase.hora })
                              }
                            >
                              {texto}
                            </button>
                          ) : (
                            texto
                          )}
                          {pase.id === actual && " (actual)"}
                        </li>
                      );
                    })}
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
