"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { Origen } from "@/acceso/cartelera-permitida";
import { deMarcadas, deshacer, fijar, idsDe, quitar, type Ajuste } from "@/planes/ajustes";
import type { PeliculaVista } from "@/planes/cartelera-vista";
import { fechasDe, opcionesDisponibles, type Filtros } from "@/planes/filtros";
import type { Preferencias } from "@/planes/preferencias";
import { MAXIMO_HUECOS, type HuecoSolicitado, type Respuesta } from "@/planes/tipos";
import { pedirPlanes } from "./acciones";
import { BOTON, CAMPO } from "./estilos";
import { ListaDePeliculas } from "./lista-de-peliculas";
import { ListaDePlanes } from "./lista-de-planes";
import { VolverAEntrar } from "./sesion";
import { TusAjustes } from "./tus-ajustes";
import { TusFiltros } from "./tus-filtros";
import { TusPreferencias } from "./tus-preferencias";
import { useFiltros } from "./use-filtros";
import { useMarcas } from "./use-marcas";
import { usePreferencias } from "./use-preferencias";

interface Props {
  /** Cartelera con la que se ha hecho la página: los planes deben usar la misma. */
  origen: Origen;
  peliculas: PeliculaVista[];
  primeraFecha: string;
  ultimaFecha: string;
  /** Fecha y hora de Madrid al abrir la página: no se puede pedir nada anterior. */
  ahora: { fecha: string; hora: string };
}

export function Planificador({ origen, peliculas, primeraFecha, ultimaFecha, ahora }: Props) {
  const [huecos, setHuecos] = useState<(HuecoSolicitado & { clave: number })[]>([
    { clave: 0, fecha: primeraFecha, inicio: masTarde("18:00", horaMinima(primeraFecha, ahora)), fin: "01:00" },
  ]);
  const siguienteClave = useRef(1);
  const { marcas, marcar, quitarTodas } = useMarcas(peliculas);
  const { preferencias, guardarPreferencias } = usePreferencias();
  const { filtros, guardarFiltros } = useFiltros();
  // Solo cambia lo que se ve en la lista. No se guarda: en unos días no valdría.
  const [fecha, setFecha] = useState<string | null>(null);
  const fechas = useMemo(() => fechasDe(peliculas), [peliculas]);
  const disponibles = useMemo(() => opcionesDisponibles(peliculas), [peliculas]);
  const [recibida, setRecibida] = useState<{ respuesta: Respuesta; huella: string } | null>(null);
  const [calculando, iniciar] = useTransition();
  const [todosLosAjustes, setAjustes] = useState<Ajuste[]>([]);
  const ajustes = deMarcadas(todosLosAjustes, marcas);
  const resultado = useRef<HTMLDivElement>(null);

  // Los planes solo se muestran si corresponden a las marcas, preferencias y filtros actuales, que
  // también pueden cambiar desde otra pestaña. Al cambiar un hueco se quitan directamente.
  const huellaCon = ({ cines, perfil }: Preferencias, filtros: Filtros) =>
    JSON.stringify([Object.entries(marcas).sort(), cines, perfil, filtros.versiones, filtros.cines]);
  const respuesta = recibida?.huella === huellaCon(preferencias, filtros) ? recibida.respuesta : null;

  // Al recalcular puede desaparecer el botón pulsado. Sin esto, quien usa el teclado volvería
  // al principio de la página.
  useEffect(() => {
    if (recibida && document.activeElement === document.body) resultado.current?.focus({ preventScroll: true });
  }, [recibida]);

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

  const solicitados = huecos.map(({ fecha, inicio, fin }) => ({ fecha, inicio, fin }));

  function calcular(conAjustes: Ajuste[], conPreferencias = preferencias, conFiltros = filtros) {
    const huella = huellaCon(conPreferencias, conFiltros);
    // Los planes a la vista se dejan, atenuados, hasta tener los nuevos.
    setRecibida(respuesta && { respuesta, huella });
    iniciar(async () => {
      try {
        const respuesta = await pedirPlanes(origen, {
          marcas,
          huecos: solicitados,
          fijados: idsDe(conAjustes, "fijado"),
          quitados: idsDe(conAjustes, "quitado"),
          preferencias: conPreferencias,
          filtros: conFiltros,
        });
        setRecibida({ respuesta, huella });
      } catch {
        const mensaje = "No se han podido calcular los planes. Inténtalo de nuevo.";
        setRecibida({ respuesta: { ok: false, mensaje }, huella });
      }
    });
  }

  function ajustar(nuevos: Ajuste[]) {
    if (calculando) return;
    setAjustes(nuevos);
    // Sin planes a la vista, el ajuste se aplicará al pedirlos.
    if (respuesta) calcular(nuevos);
  }

  function cambiarPreferencias(nuevas: Preferencias) {
    guardarPreferencias(nuevas);
    if (respuesta || calculando) calcular(ajustes, nuevas);
  }

  function cambiarFiltros(nuevos: Filtros) {
    guardarFiltros(nuevos);
    if (respuesta || calculando) calcular(ajustes, preferencias, nuevos);
  }

  return (
    <>
      <form
        onSubmit={(evento) => {
          evento.preventDefault();
          calcular(ajustes);
        }}
      >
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
                      min={horaMinima(hueco.fecha, ahora)}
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
                  {hueco.inicio !== "" && hueco.inicio < (horaMinima(hueco.fecha, ahora) ?? "") && (
                    <span className="text-sm font-medium" role="status">
                      Esa hora ya ha pasado: pon las {ahora.hora} o más tarde.
                    </span>
                  )}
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

        </fieldset>

        {/* Fuera de los grupos: desactivarlos al recalcular haría perder el foco del teclado. */}
        <TusFiltros
          filtros={filtros}
          disponibles={disponibles}
          cambiar={cambiarFiltros}
          fechas={fechas}
          fecha={fecha}
          cambiarFecha={setFecha}
        />

        <fieldset disabled={calculando}>
          <ListaDePeliculas
            origen={origen}
            peliculas={peliculas}
            filtros={filtros}
            fecha={fecha}
            marcas={marcas}
            marcar={(id, marca) => {
              marcar(id, marca);
              if (!marca) setAjustes(ajustes.filter(({ pase }) => pase.peliculaId !== id));
            }}
            quitarTodas={() => {
              quitarTodas();
              setAjustes([]);
            }}
          />
        </fieldset>

        <TusPreferencias
          preferencias={preferencias}
          disponibles={disponibles.cines}
          cambiar={cambiarPreferencias}
        />

        <button
          type="submit"
          disabled={calculando}
          className="mt-6 rounded bg-foreground px-5 py-2 font-medium text-background disabled:opacity-50"
        >
          {calculando ? "Calculando…" : "Proponer planes"}
        </button>
        <p className="mt-2 text-sm opacity-70">3 películas al día como máximo y pausas de comida y cena.</p>
      </form>

      <div ref={resultado} tabIndex={-1} aria-busy={calculando} className={calculando ? "opacity-50" : ""}>
        <TusAjustes
          ajustes={ajustes}
          deshacer={(paseId) => ajustar(deshacer(ajustes, paseId))}
          deshacerTodos={() => ajustar([])}
        />
        {/* Solo se anuncia un resumen: leer los planes enteros en cada ajuste sería excesivo. */}
        <div aria-live="polite">
          {respuesta?.ok === false && (
            <p className="mt-8 rounded border border-current/30 p-4">
              {respuesta.mensaje} {respuesta.sesionCaducada && <VolverAEntrar />}
            </p>
          )}
          {respuesta?.ok && <p className="sr-only">Planes calculados: {respuesta.planes.length}</p>}
        </div>
        {respuesta?.ok && (
          <ListaDePlanes
            planes={respuesta.planes}
            control={{
              origen,
              fijados: new Set(idsDe(ajustes, "fijado")),
              huecos: solicitados,
              filtros,
              fijar: (pase) => ajustar(fijar(ajustes, pase)),
              quitar: (pase) => ajustar(quitar(ajustes, pase)),
              soltar: (paseId) => ajustar(deshacer(ajustes, paseId)),
            }}
          />
        )}
      </div>
    </>
  );
}

/** Primera hora que se puede pedir ese día, si es hoy. */
function horaMinima(fecha: string, ahora: Props["ahora"]): string | undefined {
  return fecha === ahora.fecha ? ahora.hora : undefined;
}

function masTarde(hora: string, minima: string | undefined): string {
  return minima && minima > hora ? minima : hora;
}

function diaSiguiente(fecha: string): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}
