"use client";

import { useState } from "react";
import type { ResumenDeCarga } from "@/data/guardado";
import type { FichaVista } from "@/tmdb/fichas";
import { fechaLarga, fechaYHora } from "../estilos";
import { VolverAEntrar } from "../sesion";
import { cargarHorarios, type ResultadoDeCarga } from "./acciones";

const LISTA = new Intl.ListFormat("es", { type: "conjunction" });
const FICHERO =
  "mt-1 block text-sm file:mr-3 file:rounded file:border file:border-current/30 file:bg-transparent file:px-3 file:py-1";
/** El servidor rechaza las peticiones de más de 1 MB, sin explicar el motivo. */
const MAXIMO_BYTES = 900_000;

interface Props {
  /** Hay otra tarea en marcha: no se puede cargar. */
  ocupado: boolean;
  alCargar: (fichas: FichaVista[]) => void;
}

export function Formulario({ ocupado, alCargar }: Props) {
  const [resultado, setResultado] = useState<ResultadoDeCarga | "sin-respuesta" | null>(null);
  // Sin useTransition: seguiría en marcha durante la búsqueda en TMDB, que empieza al terminar.
  const [cargando, setCargando] = useState(false);

  async function enviar(datos: FormData) {
    const fichero = datos.get("horarios");
    if (fichero instanceof File && fichero.size > MAXIMO_BYTES) {
      setResultado({ ok: false, errores: ["El fichero ocupa demasiado: 0,9 MB como máximo."] });
      return;
    }
    datos.set("recogido", String(fichero instanceof File ? fichero.lastModified : ""));
    setResultado(null);
    setCargando(true);
    try {
      const nuevo = await cargarHorarios(datos);
      setResultado(nuevo);
      if (nuevo.ok) alCargar(nuevo.fichas);
    } catch {
      // Puede haberse cortado después de guardar: no se afirma que no haya cambiado nada.
      setResultado("sin-respuesta");
    } finally {
      setCargando(false);
    }
  }

  return (
    <>
      <form
        className="mt-8"
        onSubmit={(evento) => {
          // Sin `action`, para que un error no quite el fichero elegido.
          evento.preventDefault();
          void enviar(new FormData(evento.currentTarget));
        }}
      >
        <label className="block">
          Horarios (CSV del extractor)
          <input type="file" name="horarios" accept=".csv" required className={FICHERO} />
        </label>
        <button
          type="submit"
          disabled={cargando || ocupado}
          className="mt-6 rounded bg-foreground px-5 py-2 font-medium text-background disabled:opacity-50"
        >
          {cargando ? "Cargando…" : "Cargar"}
        </button>
      </form>
      <div aria-live="polite" className="mt-8">
        {resultado === "sin-respuesta" && (
          <p className="rounded border border-current/30 p-4">
            No se sabe si la carga ha terminado. Puedes repetirla: cargar dos veces lo mismo no duplica nada.
          </p>
        )}
        {resultado !== "sin-respuesta" && resultado?.ok === false && (
          <div className="rounded border border-current/30 p-4">
            <p className="font-medium">No se han cargado los horarios.</p>
            <ul className="mt-2 space-y-1">
              {resultado.errores.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
            {resultado.sesionCaducada && <VolverAEntrar volverA="/cargar" />}
          </div>
        )}
        {resultado !== "sin-respuesta" && resultado?.ok && <Resumen resumen={resultado.resumen} />}
      </div>
    </>
  );
}

function Resumen({ resumen: { cines, sinDatos, peliculas } }: { resumen: ResumenDeCarga }) {
  return (
    <div className="rounded border border-current/30 p-4">
      <p className="font-medium">Horarios cargados: {peliculas} películas.</p>
      <ul className="mt-2 space-y-1">
        {cines.map(({ nombre, pases, desde, hasta, conservadoDe }) => (
          <li key={nombre}>
            <strong className="font-medium">{nombre}</strong>: {pases} pases, del {fechaLarga(desde)} al{" "}
            {fechaLarga(hasta)}.
            {conservadoDe && ` No venía en el fichero: siguen sus horarios del ${fechaYHora(conservadoDe)}.`}
          </li>
        ))}
        {sinDatos.length > 0 && <li>Sin horarios: {LISTA.format(sinDatos)}.</li>}
      </ul>
    </div>
  );
}
