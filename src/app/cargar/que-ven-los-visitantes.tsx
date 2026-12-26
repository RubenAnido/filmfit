"use client";

import { useState, useTransition } from "react";
import { compartirHorarios } from "./acciones";

const OPCIONES = [
  { publico: false, texto: "Datos ficticios" },
  { publico: true, texto: "Mis horarios reales" },
];

export function QueVenLosVisitantes({ publico }: { publico: boolean }) {
  const [elegido, setElegido] = useState(publico);
  const [mensaje, setMensaje] = useState("");
  const [guardando, iniciar] = useTransition();

  function elegir(nuevo: boolean) {
    if (guardando || nuevo === elegido) return;
    if (nuevo && !confirm("Cualquiera podrá ver tus horarios reales sin iniciar sesión. ¿Compartirlos?")) return;
    setMensaje("");
    iniciar(async () => {
      try {
        const error = await compartirHorarios(nuevo);
        if (!error) setElegido(nuevo);
        setMensaje(error ?? (nuevo ? "Los visitantes ya ven tus horarios." : "Los visitantes vuelven a ver la demo."));
      } catch {
        setMensaje("No se sabe si se ha guardado. Recarga la página para comprobarlo.");
      }
    });
  }

  return (
    <fieldset className="mt-10" aria-busy={guardando}>
      <legend className="text-xl font-semibold">Los visitantes ven</legend>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
        {OPCIONES.map(({ publico: valor, texto }) => (
          <label key={texto} className="flex items-center gap-2">
            <input type="radio" name="visitantes" checked={elegido === valor} onChange={() => elegir(valor)} />
            {texto}
          </label>
        ))}
      </div>
      <p className="mt-2 text-sm opacity-70">
        Tú ves siempre los reales. Los visitantes no pueden cargarlos ni cambiar esta opción.
      </p>
      <p className="mt-2 text-sm font-medium" role="status">
        {guardando ? "Guardando…" : mensaje}
      </p>
    </fieldset>
  );
}
