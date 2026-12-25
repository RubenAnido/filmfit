"use client";

import { useRef, useState, useTransition } from "react";
import type { Marca } from "@/engine/tipos";
import { MAXIMO_HUECOS, MAXIMO_MARCADAS, type HuecoSolicitado, type Respuesta } from "@/planes/tipos";
import { pedirPlanes } from "./acciones";
import { ListaDePlanes } from "./lista-de-planes";
import { useMarcas } from "./use-marcas";

interface Props {
  peliculas: { id: string; titulo: string; director: string }[];
  primeraFecha: string;
  ultimaFecha: string;
}

const OPCIONES: { valor: Marca | null; texto: string }[] = [
  { valor: null, texto: "No" },
  { valor: "me-apetece", texto: "Me apetece" },
  { valor: "imprescindible", texto: "Imprescindible" },
];

const CAMPO = "rounded border border-current/30 bg-background px-2 py-1";
const BOTON = "rounded border border-current/30 px-3 py-1 hover:bg-current/10 disabled:opacity-50";

export function Planificador({ peliculas, primeraFecha, ultimaFecha }: Props) {
  const [huecos, setHuecos] = useState<(HuecoSolicitado & { clave: number })[]>([
    { clave: 0, fecha: primeraFecha, inicio: "18:00", fin: "01:00" },
  ]);
  const siguienteClave = useRef(1);
  const { marcas, marcar, quitarTodas } = useMarcas(peliculas);
  const [recibida, setRecibida] = useState<{ respuesta: Respuesta; marcas: string } | null>(null);
  const [calculando, iniciar] = useTransition();
  const marcadas = Object.keys(marcas).length;

  // Los planes solo se muestran si corresponden a las marcas actuales, que también pueden
  // cambiar desde otra pestaña. Al cambiar un hueco se quitan directamente.
  const huellaDeMarcas = JSON.stringify(Object.entries(marcas).sort());
  const respuesta = recibida?.marcas === huellaDeMarcas ? recibida.respuesta : null;

  function cambiarHueco(clave: number, cambio: Partial<HuecoSolicitado>) {
    setHuecos(huecos.map((hueco) => (hueco.clave === clave ? { ...hueco, ...cambio } : hueco)));
    setRecibida(null);
  }

  function anadirHueco() {
    const ultimo = huecos.at(-1);
    const fecha = ultimo?.fecha ? diaSiguiente(ultimo.fecha) : primeraFecha;
    setHuecos([
      ...huecos,
      {
        clave: siguienteClave.current++,
        fecha: fecha > ultimaFecha ? ultimaFecha : fecha,
        inicio: ultimo?.inicio ?? "18:00",
        fin: ultimo?.fin ?? "01:00",
      },
    ]);
    setRecibida(null);
  }

  function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    iniciar(async () => {
      try {
        const solicitud = { marcas, huecos: huecos.map(({ fecha, inicio, fin }) => ({ fecha, inicio, fin })) };
        setRecibida({ respuesta: await pedirPlanes(solicitud), marcas: huellaDeMarcas });
      } catch {
        const mensaje = "No se han podido calcular los planes. Inténtalo de nuevo.";
        setRecibida({ respuesta: { ok: false, mensaje }, marcas: huellaDeMarcas });
      }
    });
  }

  return (
    <>
      <form onSubmit={enviar}>
        <fieldset disabled={calculando}>
          <section className="mt-8">
            <h2 className="text-xl font-semibold">Tus huecos</h2>
            <ul className="mt-3 space-y-2">
              {huecos.map((hueco, i) => (
                <li key={hueco.clave} className="flex flex-wrap items-center gap-3">
                  <input
                    type="date"
                    required
                    aria-label={`Fecha del hueco ${i + 1}`}
                    className={CAMPO}
                    min={primeraFecha}
                    max={ultimaFecha}
                    value={hueco.fecha}
                    onChange={(e) => cambiarHueco(hueco.clave, { fecha: e.target.value })}
                  />
                  <label className="flex items-center gap-2">
                    de
                    <input
                      type="time"
                      required
                      className={CAMPO}
                      value={hueco.inicio}
                      onChange={(e) => cambiarHueco(hueco.clave, { inicio: e.target.value })}
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    a
                    <input
                      type="time"
                      required
                      className={CAMPO}
                      value={hueco.fin}
                      onChange={(e) => cambiarHueco(hueco.clave, { fin: e.target.value })}
                    />
                  </label>
                  {hueco.fin !== "" && hueco.fin < hueco.inicio && (
                    <span className="text-sm opacity-70">del día siguiente</span>
                  )}
                  {huecos.length > 1 && (
                    <button
                      type="button"
                      className={BOTON}
                      aria-label={`Quitar el hueco ${i + 1}`}
                      onClick={() => {
                        setHuecos(huecos.filter(({ clave }) => clave !== hueco.clave));
                        setRecibida(null);
                      }}
                    >
                      Quitar
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {huecos.length < MAXIMO_HUECOS && (
              <button type="button" className={`${BOTON} mt-3`} onClick={anadirHueco}>
                Añadir hueco
              </button>
            )}
          </section>

          <section className="mt-8">
            <h2 className="text-xl font-semibold">Películas</h2>
            <p className="mt-1 text-sm opacity-70">
              {marcadas} de {MAXIMO_MARCADAS} marcadas como máximo. Las que no marques no entran en los planes.
              Las marcas se guardan en este navegador.
            </p>
            {marcadas > 0 && (
              <button
                type="button"
                className={`${BOTON} mt-2`}
                onClick={() => {
                  if (confirm("¿Quitar todas las marcas?")) quitarTodas();
                }}
              >
                Quitar todas las marcas
              </button>
            )}
            <ul className="mt-3 divide-y divide-current/15">
              {peliculas.map((pelicula) => (
                <li key={pelicula.id}>
                  <fieldset className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
                    <legend className="float-left contents">
                      <span className="min-w-60 flex-1">
                        {pelicula.titulo} <span className="text-sm opacity-70">{pelicula.director}</span>
                      </span>
                    </legend>
                    {OPCIONES.map(({ valor, texto }) => (
                      <label key={texto} className="flex items-center gap-1.5">
                        <input
                          type="radio"
                          name={`marca-${pelicula.id}`}
                          checked={(marcas[pelicula.id] ?? null) === valor}
                          disabled={valor !== null && !marcas[pelicula.id] && marcadas >= MAXIMO_MARCADAS}
                          onChange={() => marcar(pelicula.id, valor)}
                        />
                        {texto}
                      </label>
                    ))}
                  </fieldset>
                </li>
              ))}
            </ul>
          </section>

          <button
            type="submit"
            className="mt-6 rounded bg-foreground px-5 py-2 font-medium text-background disabled:opacity-50"
          >
            {calculando ? "Calculando…" : "Proponer planes"}
          </button>
          <p className="mt-2 text-sm opacity-70">
            Margen relajado, 3 películas al día como máximo y pausas de comida y cena.
          </p>
        </fieldset>
      </form>

      <div aria-live="polite">
        {respuesta?.ok === false && (
          <p className="mt-8 rounded border border-current/30 p-4">{respuesta.mensaje}</p>
        )}
        {respuesta?.ok && <ListaDePlanes planes={respuesta.planes} />}
      </div>
    </>
  );
}

function diaSiguiente(fecha: string): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}
