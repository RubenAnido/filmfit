import { useState, useTransition } from "react";
import type { SinDatos } from "@/acceso/cartelera-permitida";
import type { DiaDePases } from "@/planes/cartelera-vista";

export type ErrorDePases = "fallo" | SinDatos;

/** Desplegable de pases: se piden al servidor una sola vez, al abrirlo; si falla, se reintenta al reabrir. */
export function usePasesAlAbrir(pedir: () => Promise<DiaDePases[] | SinDatos>) {
  const [abierto, setAbierto] = useState(false);
  const [dias, setDias] = useState<DiaDePases[] | null>(null);
  const [error, setError] = useState<ErrorDePases | null>(null);
  const [cargando, iniciar] = useTransition();

  function alternar() {
    setAbierto(!abierto);
    if (abierto || dias || cargando) return;
    setError(null);
    iniciar(async () => {
      try {
        const pedidos = await pedir();
        if (typeof pedidos === "string") setError(pedidos);
        else setDias(pedidos);
      } catch {
        setError("fallo");
      }
    });
  }

  return { abierto, alternar, dias, cargando, error };
}
