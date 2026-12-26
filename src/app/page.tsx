import Image from "next/image";
import { Suspense } from "react";
import { carteleraDeLaPagina } from "@/acceso/cartelera-permitida";
import { deMinutos } from "@/data/fechas";
import { resumirPeliculas } from "@/planes/cartelera-vista";
import { Planificador } from "./planificador";
import { Sesion } from "./sesion";
import logoTmdb from "./tmdb.svg";

const FORMATO_FECHA = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Madrid",
});

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-3xl font-semibold">FilmFit</h1>
      <p className="mt-2 opacity-80">Planes de cine a partir de tus huecos libres.</p>
      {/* Lo de arriba es igual para todos y se envía ya; el resto depende de quién la abra. */}
      <Suspense fallback={<p className="mt-8 opacity-70">Cargando la cartelera…</p>}>
        <Contenido />
      </Suspense>
    </main>
  );
}

async function Contenido() {
  const { cartelera, datosReales, usaTmdb, acceso, origen } = await carteleraDeLaPagina();
  const inicios = cartelera.pases.map((pase) => pase.inicio);

  return (
    <>
      <p className="opacity-80">
        {datosReales
          ? `Cartelera real, recogida el ${FORMATO_FECHA.format(datosReales)}.`
          : "Los datos son ficticios."}
        {!datosReales && acceso.tipo === "propietario" && " Todavía no hay horarios reales cargados."}
      </p>
      <Sesion acceso={acceso} />
      <Planificador
        origen={origen}
        peliculas={resumirPeliculas(cartelera)}
        primeraFecha={deMinutos(Math.min(...inicios)).fecha}
        ultimaFecha={deMinutos(Math.max(...inicios)).fecha}
      />
      {usaTmdb && (
        <footer className="mt-16 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-current/15 pt-4 text-sm">
          <Image src={logoTmdb} alt="TMDB" className="h-3 w-auto" />
          {/* El aviso va en inglés porque es el texto que exigen sus condiciones. */}
          <p className="opacity-70">
            El idioma original de las películas procede de TMDB.{" "}
            <span lang="en">
              This product uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.
            </span>
          </p>
        </footer>
      )}
    </>
  );
}
