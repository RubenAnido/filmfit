import { useState, useTransition } from "react";
import type { SinDatos } from "@/acceso/cartelera-permitida";

export type ErrorDePases = "fallo" | SinDatos;

/** Algo que se abre y se cierra. Sus datos se piden al servidor una sola vez, al abrirlo; si falla, se reintenta al reabrir. */
export function useAlAbrir<T extends object>(pedir: () => Promise<T | SinDatos>) {
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<ErrorDePases | null>(null);
  const [cargando, iniciar] = useTransition();

  function alternar() {
    setAbierto(!abierto);
    if (abierto || datos || cargando) return;
    setError(null);
    iniciar(async () => {
      try {
        const pedidos = await pedir();
        if (typeof pedidos === "string") setError(pedidos);
        else setDatos(pedidos);
      } catch {
        setError("fallo");
      }
    });
  }

  return { abierto, alternar, datos, cargando, error };
}
