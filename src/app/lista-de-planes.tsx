import type { Criterio } from "@/engine/tipos";
import type { PlanVista } from "@/planes/tipos";

const NOMBRE_CRITERIO: Record<Criterio, string> = {
  "mas-compacto": "Más compacto",
  "acaba-antes": "Acaba antes",
  "cines-favoritos": "Cines favoritos",
};

const FORMATO_FECHA = new Intl.DateTimeFormat("es-ES", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

export function ListaDePlanes({ planes }: { planes: PlanVista[] }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold">
        {planes.length === 1 ? "Un plan" : `${planes.length} planes`}
      </h2>
      <ol className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {planes.map((plan) => (
          <li key={plan.criterios.join()} className="rounded border border-current/30 p-4">
            <h3 className="font-semibold">{plan.criterios.map((c) => NOMBRE_CRITERIO[c]).join(" · ")}</h3>
            {plan.dias.map((dia) => (
              <div key={dia.fecha} className="mt-3">
                <h4 className="text-sm font-medium first-letter:uppercase">
                  {FORMATO_FECHA.format(new Date(`${dia.fecha}T00:00:00Z`))}
                </h4>
                <ul className="mt-1 space-y-2">
                  {dia.pases.map((pase) => (
                    <li key={pase.id}>
                      <span className="tabular-nums">
                        {pase.inicio}–{pase.fin}
                      </span>{" "}
                      {pase.titulo}
                      <span className="block text-sm opacity-70">
                        {pase.cine} · {pase.version}
                        {pase.deMadrugada && " · de madrugada"}
                      </span>
                    </li>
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
