import { useState, useTransition } from "react";
import type { DiaDePases } from "@/planes/cartelera-vista";

/** Desplegable de pases: se piden al servidor una sola vez, al abrirlo; si falla, se reintenta al reabrir. */
export function usePasesAlAbrir(pedir: () => Promise<DiaDePases[]>) {
  const [abierto, setAbierto] = useState(false);
  const [dias, setDias] = useState<DiaDePases[] | null>(null);
  const [error, setError] = useState(false);
  const [cargando, iniciar] = useTransition();

  function alternar() {
    setAbierto(!abierto);
    if (abierto || dias || cargando) return;
    setError(false);
    iniciar(async () => {
      try {
        setDias(await pedir());
      } catch {
        setError(true);
      }
    });
  }

  return { abierto, alternar, dias, cargando, error };
}
