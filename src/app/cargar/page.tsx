import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { obtenerAcceso, sonPublicos } from "@/acceso/cartelera-permitida";
import { obtenerAlmacen } from "@/almacen/almacen";
import { ahoraEnMadrid, deMinutos } from "@/data/fechas";
import { leerGuardado } from "@/data/guardado";
import { verFichas, type FichaVista } from "@/tmdb/fichas";
import { AvisoTmdb } from "../aviso-tmdb";
import { Sesion } from "../sesion";
import { Carga } from "./carga";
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
  const fichas = permitido ? await fichasGuardadas() : [];
  return (
    <div className="mt-2">
      <Sesion acceso={acceso} volverA="/cargar" />
      {!permitido ? (
        <p className="mt-8">Solo el propietario puede cargar horarios.</p>
      ) : obtenerAlmacen() ? (
        <>
          <Carga iniciales={fichas} conTmdb={Boolean(process.env.TMDB_CLAVE?.trim())} />
          <QueVenLosVisitantes publico={await sonPublicos()} />
          {fichas.some(({ tmdbId }) => tmdbId !== null) && <AvisoTmdb />}
        </>
      ) : (
        <p className="mt-8">La carga de horarios no está activada.</p>
      )}
    </div>
  );
}

async function fichasGuardadas(): Promise<FichaVista[]> {
  const guardado = leerGuardado((await obtenerAlmacen()?.leer()) ?? "");
  return guardado ? verFichas(guardado, deMinutos(ahoraEnMadrid()).fecha) : [];
}
