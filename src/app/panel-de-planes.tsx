import { useEffect, useRef } from "react";
import type { Ajuste } from "@/planes/ajustes";
import type { Respuesta } from "@/planes/tipos";
import { ListaDePlanes } from "./lista-de-planes";
import type { ControlDeAjustes } from "./pase-de-plan";
import { VolverAEntrar } from "./sesion";
import { TusAjustes } from "./tus-ajustes";

interface Props {
  /** null si aún no se han pedido planes con lo elegido ahora. */
  respuesta: Respuesta | null;
  calculando: boolean;
  hayMarcas: boolean;
  ajustes: Ajuste[];
  deshacerTodos: () => void;
  control: ControlDeAjustes;
}

/** Los planes propuestos o el motivo por el que no los hay. */
export function PanelDePlanes({ respuesta, calculando, hayMarcas, ajustes, deshacerTodos, control }: Props) {
  const panel = useRef<HTMLDivElement>(null);

  // Al empezar o acabar de recalcular puede desaparecer el botón pulsado. Sin esto, quien usa el
  // teclado volvería al principio de la página.
  useEffect(() => {
    if (respuesta && document.activeElement === document.body) panel.current?.focus({ preventScroll: true });
  }, [respuesta, calculando]);

  return (
    <div ref={panel} tabIndex={-1} aria-busy={calculando} className={calculando ? "opacity-50" : ""}>
      <TusAjustes ajustes={ajustes} deshacer={control.soltar} deshacerTodos={deshacerTodos} />
      {!respuesta && (
        <p className="opacity-80">
          {calculando
            ? "Calculando…"
            : hayMarcas
              ? "Pulsa «Proponer planes» para ver los que encajan con lo que has elegido."
              : "Marca primero las películas que quieres ver, en la pestaña «Películas»."}
        </p>
      )}
      {/* Solo se anuncia un resumen: leer los planes enteros en cada ajuste sería excesivo. */}
      <div aria-live="polite">
        {respuesta?.ok === false && (
          <p className="rounded border border-current/30 p-4">
            {respuesta.mensaje} {respuesta.sesionCaducada && <VolverAEntrar />}
          </p>
        )}
        {respuesta?.ok && <p className="sr-only">Planes calculados: {respuesta.planes.length}</p>}
      </div>
      {respuesta?.ok && <ListaDePlanes planes={respuesta.planes} control={control} />}
    </div>
  );
}
