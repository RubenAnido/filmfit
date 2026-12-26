import { useState, useTransition } from "react";
import type { FichaTmdb } from "@/tmdb/emparejar";
import { direccionEnTmdb, leerNumero, type FichaVista } from "@/tmdb/fichas";
import { BOTON, CAMPO } from "../estilos";
import { Cartel } from "../cartel";
import { VolverAEntrar } from "../sesion";
import { elegirFicha, pedirCandidatas, type Candidatas, type FalloDeTmdb } from "./acciones-tmdb";

interface Props {
  fichas: FichaVista[];
  cambiarFichas: (nuevas: FichaVista[]) => void;
  /** Opciones ya conocidas de las dudosas. */
  candidatas: Candidatas;
  /** null si no se está buscando. */
  avance: { hechas: number; total: number } | null;
  fallo: FalloDeTmdb | null;
  buscar: () => void;
}

const ENLACE = "underline underline-offset-2";

export function Fichas({ fichas, cambiarFichas, candidatas, avance, fallo, buscar }: Props) {
  const conFicha = fichas.filter(({ estado }) => estado === "con-ficha").length;
  const pendientes = fichas.filter(({ pendiente }) => pendiente).length;
  // Las que aún se van a consultar pueden resolverse solas.
  const dudosas = fichas.filter(({ estado, pendiente }) => estado === "dudosa" && !pendiente);
  const fila = (ficha: FichaVista) => (
    <Fila key={ficha.id} ficha={ficha} conocidas={candidatas[ficha.id]} cambiarFichas={cambiarFichas} ocupado={avance !== null} />
  );

  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold">Fichas de TMDB</h2>
      <p className="mt-1 text-sm opacity-70">
        Dan el título, el cartel, el argumento y otros datos de cada película. El país y el idioma original distinguen el cine español del doblado.
      </p>
      <p className="mt-3" role="status">
        {avance
          ? `Buscando en TMDB: ${avance.hechas} de ${avance.total}…`
          : `${conFicha} de ${fichas.length} películas tienen ficha.`}
      </p>
      {avance && (
        <progress className="mt-1 w-full max-w-sm" value={avance.hechas} max={avance.total} aria-label="Avance de la búsqueda" />
      )}
      {fallo && <Fallo {...fallo} />}
      {!avance && pendientes > 0 && (
        <button type="button" className={`${BOTON} mt-2`} onClick={buscar}>
          {pendientes === 1 ? "Buscar la que falta" : `Buscar las ${pendientes} que faltan`}
        </button>
      )}

      {dudosas.length > 0 && (
        <>
          <h3 className="mt-6 font-semibold">Sin una coincidencia segura</h3>
          <ul className="mt-2 space-y-3">{dudosas.map(fila)}</ul>
        </>
      )}
      <details className="mt-6">
        <summary className="cursor-pointer font-semibold">Revisar o corregir las demás</summary>
        <ul className="mt-2 space-y-3">{fichas.filter((ficha) => !dudosas.includes(ficha)).map(fila)}</ul>
      </details>
    </section>
  );
}

interface PropsDeFila {
  ficha: FichaVista;
  conocidas: FichaTmdb[] | undefined;
  cambiarFichas: (nuevas: FichaVista[]) => void;
  ocupado: boolean;
}

function Fila({ ficha, conocidas, cambiarFichas, ocupado }: PropsDeFila) {
  const { id, titulo, director, tmdbId, estado, pendiente } = ficha;
  const [pedidas, setPedidas] = useState<FichaTmdb[] | null>(null);
  // Las que no se han encontrado salen ya desplegadas, con el campo para escribir su ID.
  const [abierta, setAbierta] = useState(estado === "dudosa" && !pendiente);
  const [fallo, setFallo] = useState<FalloDeTmdb | null>(null);
  const [trabajando, iniciar] = useTransition();
  const opciones = pedidas ?? conocidas;

  function intentar(tarea: () => Promise<FalloDeTmdb | null>) {
    setFallo(null);
    iniciar(async () => {
      try {
        setFallo(await tarea());
      } catch {
        setFallo({ ok: false, mensaje: "No se ha podido completar. Prueba de nuevo." });
      }
    });
  }

  function alternar() {
    setAbierta(!abierta);
    if (!abierta && !opciones) pedirOpciones();
  }

  function pedirOpciones() {
    intentar(async () => {
      const resultado = await pedirCandidatas(id);
      if (!resultado.ok) return resultado;
      setPedidas(resultado.candidatas);
      return null;
    });
  }

  function elegir(numero: number | null) {
    intentar(async () => {
      const resultado = await elegirFicha(id, numero);
      if (!resultado.ok) return resultado;
      setAbierta(false);
      cambiarFichas(resultado.fichas);
      return null;
    });
  }

  return (
    <li className="rounded border border-current/20 p-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p>
          <strong className="font-medium">{titulo}</strong>{" "}
          <span className="text-sm opacity-70">{director || "sin director"}</span>{" "}
          {tmdbId !== null && (
            <a className={`${ENLACE} text-sm`} href={direccionEnTmdb({ id: tmdbId })} target="_blank" rel="noreferrer">
              Ver en TMDB
            </a>
          )}
          {estado === "resuelta" && <span className="text-sm opacity-70">· Decidida a mano, sin ficha</span>}
        </p>
        <button
          type="button"
          className={BOTON}
          aria-expanded={abierta}
          aria-label={`${estado === "dudosa" ? "Elegir" : "Cambiar"} la ficha de ${titulo}`}
          disabled={ocupado || trabajando}
          onClick={alternar}
        >
          {abierta ? "Cerrar" : estado === "dudosa" ? "Elegir" : "Cambiar"}
        </button>
      </div>
      {fallo && <Fallo {...fallo} />}
      {abierta && (
        <div className="mt-3 border-l-2 border-current/20 pl-4 text-sm" aria-busy={trabajando}>
          {!opciones && (
            <button type="button" className={BOTON} disabled={ocupado || trabajando} onClick={pedirOpciones}>
              {trabajando ? "Buscando…" : "Buscar parecidas"}
            </button>
          )}
          {opciones?.length === 0 && <p>TMDB no encuentra nada parecido.</p>}
          {opciones && opciones.length > 0 && (
            <ul className="space-y-2">
              {opciones.map((opcion) => (
                <li key={opcion.id} className="flex items-center gap-x-3">
                  <span className="relative aspect-2/3 w-12 shrink-0 overflow-hidden rounded bg-current/10">
                    {opcion.cartel && <Cartel cartel={opcion.cartel} pequeno />}
                  </span>
                  <button
                    type="button"
                    className={BOTON}
                    aria-label={`Es ${opcion.titulo}, ${opcion.estreno.slice(0, 4)}`}
                    disabled={ocupado || trabajando || opcion.id === tmdbId}
                    onClick={() => elegir(opcion.id)}
                  >
                    {opcion.id === tmdbId ? "Actual" : "Es esta"}
                  </button>
                  <span>
                    <a className={ENLACE} href={direccionEnTmdb(opcion)} target="_blank" rel="noreferrer">
                      {opcion.titulo}
                    </a>{" "}
                    ({opcion.estreno.slice(0, 4) || "sin año"}) ·{" "}
                    <span className="opacity-70">
                      {opcion.directores.join(", ") || "sin director"} · {nombreDeIdioma(opcion.idioma)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <form
            className="mt-3 flex flex-wrap items-center gap-2"
            onSubmit={(evento) => {
              evento.preventDefault();
              const numero = leerNumero(String(new FormData(evento.currentTarget).get("numero")));
              if (numero === null) setFallo({ ok: false, mensaje: "Escribe el ID de TMDB, que es un número, o la dirección de su página." });
              else elegir(numero);
            }}
          >
            <label className="flex flex-wrap items-center gap-2">
              ID de TMDB, o la dirección de su página
              <input name="numero" required className={`${CAMPO} w-40`} autoComplete="off" />
            </label>
            <button type="submit" className={BOTON} disabled={ocupado || trabajando}>
              Usar
            </button>
          </form>
          {estado !== "resuelta" && (
            <button type="button" className={`${BOTON} mt-3`} disabled={ocupado || trabajando} onClick={() => elegir(null)}>
              Ninguna
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function Fallo({ mensaje, sesionCaducada }: FalloDeTmdb) {
  return (
    <p className="mt-2 text-sm font-medium" role="alert">
      {mensaje} {sesionCaducada && <VolverAEntrar volverA="/cargar" />}
    </p>
  );
}

function nombreDeIdioma(codigo: string): string {
  try {
    return new Intl.DisplayNames("es", { type: "language" }).of(codigo) ?? codigo;
  } catch {
    return codigo || "idioma desconocido";
  }
}
