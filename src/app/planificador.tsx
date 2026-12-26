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
import { BOTON } from "./estilos";
import { ListaDePeliculas } from "./lista-de-peliculas";
import { ListaDePlanes } from "./lista-de-planes";
import { Pestanas } from "./pestanas";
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
  const zona = useRef<HTMLDivElement>(null);
  const [pestana, setPestana] = useState<"peliculas" | "planes">("peliculas");
  // Solo cuenta en pantallas estrechas: en las anchas el menú está siempre a la vista.
  const [menuAbierto, setMenuAbierto] = useState(false);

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

  /** Cambia de pestaña. Si la lista se había desplazado, vuelve a su principio. */
  function abrir(nueva: "peliculas" | "planes") {
    setPestana(nueva);
    if (zona.current && zona.current.getBoundingClientRect().top < 0) zona.current.scrollIntoView();
  }

  const listaDePeliculas = (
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
  );

  const planes = (
        <div ref={resultado} tabIndex={-1} aria-busy={calculando} className={calculando ? "opacity-50" : ""}>
          <TusAjustes
            ajustes={ajustes}
            deshacer={(paseId) => ajustar(deshacer(ajustes, paseId))}
            deshacerTodos={() => ajustar([])}
          />
          {!respuesta && (
            <p className="opacity-80">
              {calculando
                ? "Calculando…"
                : Object.keys(marcas).length === 0
                  ? "Marca primero las películas que quieres ver, en la pestaña «Películas»."
                  : "Pulsa «Proponer planes» para ver los que encajan con lo que has elegido."}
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
  );

  return (
    // En el móvil, el margen inferior deja sitio al botón, que va fijo abajo.
    <div className="mt-6 pb-20 lg:grid lg:grid-cols-[21rem_minmax(0,1fr)] lg:gap-10 lg:pb-0">
      <form
        className="lg:sticky lg:top-0 lg:flex lg:max-h-screen lg:flex-col lg:self-start"
        onSubmit={(evento) => {
          evento.preventDefault();
          setMenuAbierto(false);
          abrir("planes");
          calcular(ajustes);
        }}
      >
        <button
          type="button"
          className={`${BOTON} mb-4 w-full py-2 text-left lg:hidden`}
          aria-expanded={menuAbierto}
          aria-controls="menu"
          onClick={() => setMenuAbierto(!menuAbierto)}
        >
          {menuAbierto ? "Ocultar disponibilidad y filtros" : "Cambiar disponibilidad y filtros"}
        </button>
        {/* Al desplazarse recorta lo que sobresale: el margen a la izquierda deja sitio al contorno del foco. */}
        <div
          id="menu"
          className={`${menuAbierto ? "" : "hidden"} mb-6 space-y-6 lg:mb-0 lg:block lg:min-h-0 lg:-ml-2 lg:overflow-y-auto lg:py-3 lg:pr-3 lg:pl-2`}
        >
          {/* Sin min-w-0 no se estrecha con la barra de desplazamiento, y aparece otra horizontal. */}
          <fieldset disabled={calculando} className="min-w-0">
            <TuDisponibilidad franjas={franjas} cambiar={cambiarFranjas} dias={dias} ahora={ahora} />
          </fieldset>
          {/* Fuera del grupo: desactivarlos al recalcular haría perder el foco del teclado. */}
          <TusFiltros
            filtros={filtros}
            disponibles={disponibles}
            cambiar={cambiarFiltros}
            fechas={fechas}
            fecha={fecha}
            cambiarFecha={setFecha}
          />
          <TusPreferencias preferencias={preferencias} disponibles={disponibles.cines} cambiar={cambiarPreferencias} />
        </div>
        {/* Siempre a la vista, también en escritorio antes de desplazar la cabecera. */}
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-current/20 bg-background px-6 py-3 lg:sticky lg:px-0 lg:pr-3">
          <button
            type="submit"
            disabled={calculando}
            className="w-full rounded bg-foreground px-5 py-2 font-medium text-background disabled:opacity-50"
          >
            {calculando ? "Calculando…" : "Proponer planes"}
          </button>
        </div>
      </form>

      <div ref={zona} className="min-w-0">
        <Pestanas
          nombre="Películas y planes"
          activa={pestana}
          cambiar={abrir}
          pestanas={[
            { id: "peliculas", titulo: "Películas", contenido: listaDePeliculas },
            { id: "planes", titulo: respuesta?.ok ? `Planes (${respuesta.planes.length})` : "Planes", contenido: planes },
          ]}
        />
      </div>
    </div>
  );
}
