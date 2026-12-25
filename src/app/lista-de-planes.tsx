import type { Criterio } from "@/engine/tipos";
import { calcularEje } from "@/planes/linea-de-tiempo";
import type { PlanVista } from "@/planes/tipos";
import { fechaLarga } from "./estilos";
import { LineaDeTiempo } from "./linea-de-tiempo";
import { PaseDePlan, type ControlDeAjustes } from "./pase-de-plan";

const NOMBRE_CRITERIO: Record<Criterio, string> = {
  "mas-compacto": "Más compacto",
  "acaba-antes": "Acaba antes",
  "cines-favoritos": "Cines favoritos",
};

export function ListaDePlanes({ planes, control }: { planes: PlanVista[]; control: ControlDeAjustes }) {
  // Un solo eje para todos: la misma hora queda siempre en la misma posición.
  const eje = calcularEje(planes.flatMap((plan) => plan.dias));

  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold">
        {planes.length === 1 ? "Un plan" : `${planes.length} planes`}
      </h2>
      <p className="mt-1 text-sm opacity-70">
        Cada bloque va desde la hora anunciada, con 20 minutos de anuncios, hasta los créditos. El fondo gris
        son tus huecos.
      </p>
      <ol className="mt-3 space-y-4">
        {planes.map((plan) => (
          <li key={plan.criterios.join()} className="rounded border border-current/30 p-4">
            <h3 className="font-semibold">{plan.criterios.map((c) => NOMBRE_CRITERIO[c]).join(" · ")}</h3>
            {plan.dias.map((dia) => (
              <div key={dia.fecha} className="mt-3">
                <h4 className="text-sm font-medium first-letter:uppercase">
                  {fechaLarga(dia.fecha)}
                </h4>
                <LineaDeTiempo dia={dia} eje={eje} />
                <ul className="mt-1 space-y-1 text-sm">
                  {dia.pases.map((pase) => (
                    <PaseDePlan key={pase.id} pase={pase} control={control} />
                  ))}
                </ul>
              </div>
            ))}
            {plan.imprescindiblesFuera.length > 0 && (
              <div className="mt-3 border-t border-current/15 pt-3 text-sm">
                <p className="font-medium">Imprescindibles que quedan fuera</p>
                <ul className="mt-1 list-disc pl-5">
                  {plan.imprescindiblesFuera.map(({ titulo, motivo }) => (
                    <li key={titulo}>
                      {titulo}: {motivo}.
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
