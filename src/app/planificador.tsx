"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { Origen } from "@/acceso/cartelera-permitida";
import type { Minutos } from "@/engine/tipos";
import { deMarcadas, deshacer, fijar, idsDe, quitar, type Ajuste } from "@/planes/ajustes";
import type { PeliculaVista } from "@/planes/cartelera-vista";
import { fechasDe, opcionesDisponibles, type Filtros } from "@/planes/filtros";
import { aHueco, franjaNueva } from "@/planes/franjas";
import { escribirPreferencias, type Preferencias } from "@/planes/preferencias";
import type { Respuesta } from "@/planes/tipos";
import { pedirPlanes } from "./acciones";
import { ListaDePeliculas } from "./lista-de-peliculas";
import { ListaDePlanes } from "./lista-de-planes";
import { VolverAEntrar } from "./sesion";
import { TuDisponibilidad, type FranjaConClave } from "./tu-disponibilidad";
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
  /** Días para los que se puede pedir una franja. Hay al menos uno. */
  dias: string[];
  /** Hora de Madrid al abrir la página: no se puede pedir nada anterior. */
  ahora: Minutos;
}

export function Planificador({ origen, peliculas, dias, ahora }: Props) {
  const [franjas, setFranjas] = useState<FranjaConClave[]>([{ ...franjaNueva(dias[0]!, ahora), clave: 0 }]);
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
  // también pueden cambiar desde otra pestaña. Al cambiar una franja se quitan directamente.
  const huellaCon = (preferencias: Preferencias, filtros: Filtros) =>
    JSON.stringify([Object.entries(marcas).sort(), escribirPreferencias(preferencias), filtros.versiones, filtros.cines]);
  const respuesta = recibida?.huella === huellaCon(preferencias, filtros) ? recibida.respuesta : null;

  // Al recalcular puede desaparecer el botón pulsado. Sin esto, quien usa el teclado volvería
  // al principio de la página.
  useEffect(() => {
    if (recibida && document.activeElement === document.body) resultado.current?.focus({ preventScroll: true });
  }, [recibida]);

  function cambiarFranjas(nuevas: FranjaConClave[]) {
    setFranjas(nuevas);
    setRecibida(null);
  }

  const solicitados = franjas.map(aHueco);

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
          <TuDisponibilidad franjas={franjas} cambiar={cambiarFranjas} dias={dias} ahora={ahora} />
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
