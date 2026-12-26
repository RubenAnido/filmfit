import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { obtenerAcceso, sonPublicos } from "@/acceso/cartelera-permitida";
import { obtenerAlmacen } from "@/almacen/almacen";
import { Sesion } from "../sesion";
import { Formulario } from "./formulario";
import { QueVenLosVisitantes } from "./que-ven-los-visitantes";

export const metadata: Metadata = { title: "Cargar horarios - FilmFit" };

export default function Cargar() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-3xl font-semibold">Cargar horarios</h1>
      <p className="mt-2">
        <Link href="/" className="underline underline-offset-2">
          Volver a la cartelera
        </Link>
      </p>
      <Suspense fallback={<p className="mt-8 opacity-70">Comprobando el acceso…</p>}>
        <Contenido />
      </Suspense>
    </main>
  );
}

async function Contenido() {
  const { acceso, permitido } = await obtenerAcceso();
  return (
    <div className="mt-2">
      <Sesion acceso={acceso} volverA="/cargar" />
      {!permitido ? (
        <p className="mt-8">Solo el propietario puede cargar horarios.</p>
      ) : obtenerAlmacen() ? (
        <>
          <Formulario />
          <QueVenLosVisitantes publico={await sonPublicos()} />
        </>
      ) : (
        <p className="mt-8">La carga de horarios no está activada.</p>
      )}
    </div>
  );
}
