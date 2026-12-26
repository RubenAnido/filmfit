import { Suspense } from "react";
import { carteleraDeLaPagina } from "@/acceso/cartelera-permitida";
import { ahoraEnMadrid } from "@/data/fechas";
import { resumirPeliculas } from "@/planes/cartelera-vista";
import { diasConPases } from "@/planes/franjas";
import { soloPendientes } from "@/planes/pendientes";
import { AvisoTmdb } from "./aviso-tmdb";
import { fechaYHora } from "./estilos";
import { Planificador } from "./planificador";
import { Sesion } from "./sesion";

export default function Home() {
  return (
    <main className="mx-auto max-w-[96rem] px-6 py-8">
      <h1 className="text-3xl font-semibold">FilmFit</h1>
      <p className="mt-2 opacity-80">Planes de cine a partir de tus ratos libres.</p>
      {/* Lo de arriba es igual para todos y se envía ya; el resto depende de quién la abra. */}
      <Suspense fallback={<p className="mt-8 opacity-70">Cargando la cartelera…</p>}>
        <Contenido />
      </Suspense>
    </main>
  );
}

async function Contenido() {
  const { cartelera: completa, carteles, paises, datosReales, atrasados, huella, usaTmdb, acceso, origen, puedeCargar, publico } =
    await carteleraDeLaPagina();
  const ahora = ahoraEnMadrid();
  const cartelera = soloPendientes(completa, ahora);
  const dias = diasConPases(cartelera.pases, ahora);

  return (
    <>
      <p className="opacity-80">
        {!datosReales
          ? "Los datos son ficticios."
          : origen === "publico"
            ? `Horarios de Cinesa recogidos el ${fechaYHora(datosReales)}. Pueden haber cambiado: compruébalos antes de ir.`
            : `Cartelera real, recogida el ${fechaYHora(datosReales)}.`}
        {atrasados.map(({ cine, recogido }) => ` ${cine} no se ha actualizado desde el ${fechaYHora(recogido)}.`)}
        {origen === "real" && publico && " Los visitantes también la ven."}
        {!datosReales && acceso.tipo === "propietario" && " Todavía no hay horarios reales cargados."}
      </p>
      <Sesion acceso={acceso} puedeCargar={puedeCargar} />
      {dias.length === 0 ? (
        <p className="mt-8">Estos horarios ya han pasado.{puedeCargar && " Carga unos nuevos para hacer planes."}</p>
      ) : (
        // Con otros datos se empieza de nuevo: los planes y pases a la vista ya no valdrían.
        <Planificador
          key={huella}
          origen={origen}
          peliculas={resumirPeliculas(cartelera, { carteles, paises })}
          dias={dias}
          ahora={ahora}
        />
      )}
      {usaTmdb && <AvisoTmdb />}
    </>
  );
}
