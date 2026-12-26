"use client";

import { BOTON } from "./estilos";

/** Aparece en lugar de la página si falla algo que no se esperaba, como la lectura de los horarios. */
export default function ErrorDePagina({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-3xl font-semibold">FilmFit</h1>
      <p className="mt-6" role="alert">
        No se ha podido mostrar la página. Tus horarios y tus marcas no han cambiado.
      </p>
      <button type="button" className={`${BOTON} mt-4`} onClick={retry}>
        Reintentar
      </button>
    </main>
  );
}
