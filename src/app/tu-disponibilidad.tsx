import type { ReactNode } from "react";
import type { Minutos } from "@/engine/tipos";
import {
  DIAS_FIJOS,
  diasALaVista,
  franjaCompleta,
  franjaNueva,
  HORAS_ELEGIBLES,
  otraFranja,
  textoHora,
  type Franja,
} from "@/planes/franjas";
import { situar } from "@/planes/linea-de-tiempo";
import { MAXIMO_DIAS, MAXIMO_HUECOS } from "@/planes/tipos";
import { BarraDeFranja } from "./barra-de-franja";
import { BOTON, diaCorto, fechaLarga } from "./estilos";

export type FranjaConClave = Franja & { clave: number };

interface Props {
  franjas: FranjaConClave[];
  cambiar: (nuevas: FranjaConClave[]) => void;
  /** Días con pases: los únicos que se ofrecen. */
  dias: string[];
  ahora: Minutos;
  desactivada: boolean;
}

/** Horas que se escriben sobre las barras. */
const REFERENCIAS = [10, 14, 18, 22, 26].map((hora) => hora * 60);

export function TuDisponibilidad({ franjas, cambiar, dias, ahora, desactivada }: Props) {
  const usados = new Set(franjas.map(({ fecha }) => fecha));
  const libres = dias.slice(DIAS_FIJOS).filter((dia) => !usados.has(dia));
  const sinMasFranjas = franjas.length >= MAXIMO_HUECOS;
  const sinMasDias = sinMasFranjas || usados.size >= MAXIMO_DIAS;

  const anadir = (franja: Franja) =>
    cambiar([...franjas, { ...franja, clave: Math.max(-1, ...franjas.map(({ clave }) => clave)) + 1 }]);

  return (
    <section>
      <h2 className="text-xl font-semibold">Tu disponibilidad</h2>
      <div className="relative mt-3 h-5 text-xs tabular-nums opacity-70" aria-hidden>
        {REFERENCIAS.map((hora, i) => (
          <span
            key={hora}
            className={`absolute ${i > 0 ? "-translate-x-1/2" : ""}`}
            style={{ left: situar({ desde: hora, hasta: hora }, HORAS_ELEGIBLES).left }}
          >
            {textoHora(hora).slice(0, 2)}
          </span>
        ))}
      </div>
      <ul>
        {diasALaVista(dias, franjas).map((dia) => {
          const delDia = franjas.filter(({ fecha }) => fecha === dia);
          const otra = otraFranja(dia, delDia, ahora);
          const nombre = dias.indexOf(dia) < DIAS_FIJOS && <NombreDelDia dia={dia} />;
          return (
            <li key={dia} className="border-t border-current/20 py-2">
              {delDia.length === 0 && (
                <div className="flex items-center gap-2">
                  {nombre}
                  <button
                    type="button"
                    className="grow rounded-lg border border-dashed border-current/40 py-1 text-sm hover:bg-current/10 disabled:opacity-50"
                    aria-label={`Añadir ${fechaLarga(dia)}`}
                    disabled={sinMasDias}
                    onClick={() => anadir(franjaNueva(dia, ahora))}
                  >
                    + Añadir
                  </button>
                </div>
              )}
              {delDia.map((franja, i) => {
                const cual = `${fechaLarga(dia)}${delDia.length > 1 ? `, franja ${i + 1}` : ""}`;
                return (
                  <div key={franja.clave} className={i > 0 ? "mt-2" : ""}>
                    <div className="flex min-h-8 items-center gap-2">
                      {nombre || (
                        <select
                          className="desplegable compacto font-medium"
                          aria-label={`Cambiar el día ${fechaLarga(dia)}`}
                          value={dia}
                          // Cambian todas las del día, para que no se mezclen con las de otro.
                          onChange={({ target }) =>
                            cambiar(franjas.map((f) => (f.fecha === dia ? { ...f, fecha: target.value } : f)))
                          }
                        >
                          {dias
                            .filter((otro) => otro === dia || libres.includes(otro))
                            .map((otro) => (
                              <option key={otro} value={otro}>
                                {diaCorto(otro)}
                              </option>
                            ))}
                        </select>
                      )}
                      <span className="grow tabular-nums">
                        {textoHora(franja.desde)} – {textoHora(franja.hasta)}
                      </span>
                      {otra && i === delDia.length - 1 && (
                        <Icono
                          nombre={`Añadir otra franja, ${fechaLarga(dia)}`}
                          titulo="Añadir otra franja este día"
                          desactivado={sinMasFranjas}
                          pulsar={() => anadir(otra)}
                        >
                          <path d="M8 2.5v11M2.5 8h11" />
                        </Icono>
                      )}
                      <Icono
                        nombre={`Quitar ${cual}`}
                        titulo="Quitar"
                        pulsar={() => cambiar(franjas.filter(({ clave }) => clave !== franja.clave))}
                      >
                        <path d="m3.5 3.5 9 9m0-9-9 9" />
                      </Icono>
                    </div>
                    <BarraDeFranja
                      nombre={cual}
                      franja={franja}
                      otras={delDia.filter(({ clave }) => clave !== franja.clave)}
                      ahora={ahora}
                      desactivada={desactivada}
                      cambiar={(nueva) =>
                        cambiar(franjas.map((f) => (f.clave === franja.clave ? { ...nueva, clave: franja.clave } : f)))
                      }
                    />
                  </div>
                );
              })}
            </li>
          );
        })}
      </ul>
      {libres[0] && (
        <button
          type="button"
          className={`${BOTON} mt-1 w-full`}
          disabled={sinMasDias}
          onClick={() => anadir(franjaCompleta(libres[0]!, ahora))}
        >
          Añadir otro día
        </button>
      )}
      <p role="status" className="mt-2 text-sm opacity-70 empty:hidden">
        {sinMasFranjas
          ? `Has llegado al máximo de ${MAXIMO_HUECOS} franjas.`
          : sinMasDias && usados.size < dias.length && `Has llegado al máximo de ${MAXIMO_DIAS} días.`}
      </p>
    </section>
  );
}

function NombreDelDia({ dia }: { dia: string }) {
  const [semana, numero] = diaCorto(dia).split(" ");
  return (
    <span className="w-14 shrink-0" title={fechaLarga(dia)}>
      <span className="font-medium">{semana}</span> <span className="text-sm opacity-70">{numero}</span>
    </span>
  );
}

interface PropsDeIcono {
  nombre: string;
  titulo: string;
  desactivado?: boolean;
  pulsar: () => void;
  children: ReactNode;
}

/** Todos miden lo mismo. */
function Icono({ nombre, titulo, desactivado, pulsar, children }: PropsDeIcono) {
  return (
    <button
      type="button"
      aria-label={nombre}
      title={titulo}
      disabled={desactivado}
      onClick={pulsar}
      className="grid size-8 shrink-0 place-items-center rounded-lg opacity-70 hover:bg-current/10 hover:opacity-100 disabled:opacity-25"
    >
      <svg viewBox="0 0 16 16" aria-hidden className="size-4 fill-none stroke-current stroke-[1.6]" strokeLinecap="round">
        {children}
      </svg>
    </button>
  );
}
