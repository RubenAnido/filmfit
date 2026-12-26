"use client";

import { useState, useTransition } from "react";
import type { ResumenDeCarga } from "@/data/guardado";
import { fechaLarga, fechaYHora } from "../estilos";
import { VolverAEntrar } from "../sesion";
import { cargarHorarios, type ResultadoDeCarga } from "./acciones";

const LISTA = new Intl.ListFormat("es", { type: "conjunction" });
const FICHERO =
  "mt-1 block text-sm file:mr-3 file:rounded file:border file:border-current/30 file:bg-transparent file:px-3 file:py-1";
/** El servidor rechaza las peticiones de más de 1 MB, sin explicar el motivo. */
const MAXIMO_BYTES = 900_000;

export function Formulario() {
  const [resultado, setResultado] = useState<ResultadoDeCarga | "sin-respuesta" | null>(null);
  const [cargando, iniciar] = useTransition();

  function enviar(datos: FormData) {
    // Sin elegir fichero, el navegador envía uno vacío, que el servidor tomaría por incorrecto.
    const idiomas = datos.get("idiomas");
    if (idiomas instanceof File && idiomas.name === "") datos.delete("idiomas");
    const ficheros = [datos.get("horarios"), datos.get("idiomas")].filter((dato) => dato instanceof File);
    if (ficheros.reduce((total, { size }) => total + size, 0) > MAXIMO_BYTES) {
      setResultado({ ok: false, errores: ["Los ficheros ocupan demasiado: entre los dos, 0,9 MB como máximo."] });
      return;
    }
    datos.set("recogido", String(ficheros[0]?.lastModified ?? ""));
    setResultado(null);
    iniciar(async () => {
      try {
        setResultado(await cargarHorarios(datos));
      } catch {
        // Puede haberse cortado después de guardar: no se afirma que no haya cambiado nada.
        setResultado("sin-respuesta");
      }
    });
  }

  return (
    <>
      <form
        className="mt-8"
        onSubmit={(evento) => {
          // Sin `action`, para que un error no vacíe los ficheros elegidos.
          evento.preventDefault();
          enviar(new FormData(evento.currentTarget));
        }}
      >
        <label className="block">
          Horarios (CSV del extractor)
          <input type="file" name="horarios" accept=".csv" required className={FICHERO} />
        </label>
        <label className="mt-5 block">
          Idiomas (<code>idiomas.json</code>), opcional
          <input type="file" name="idiomas" accept=".json" className={FICHERO} />
        </label>
        <p className="mt-1 text-sm opacity-70">
          Lo genera <code>npm run tmdb</code> y permite distinguir el cine español del doblado.
        </p>
        <button
          type="submit"
          disabled={cargando}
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

function Resumen({ resumen: { cines, sinDatos, peliculas, sinConfirmar } }: { resumen: ResumenDeCarga }) {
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
        {sinConfirmar > 0 && (
          <li>
            Películas en castellano sin confirmar: {sinConfirmar}. Para distinguirlas, ejecuta{" "}
            <code>npm run tmdb</code> y repite la carga con <code>idiomas.json</code>.
          </li>
        )}
      </ul>
    </div>
  );
}
