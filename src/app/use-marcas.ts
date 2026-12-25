import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { Marca } from "@/engine/tipos";
import { escribirMarcas, leerMarcas, marcasEnCartelera, ponerAlDia, ponerMarca, type MarcasGuardadas } from "@/planes/marcas";

const CLAVE = "filmfit:marcas";

// Si el navegador no permite guardar, las marcas funcionan igual hasta cerrar la página.
let enMemoria: string | null = null;
let soloMemoria = false;
const oyentes = new Set<() => void>();

function leerTexto(): string | null {
  if (soloMemoria) return enMemoria;
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return enMemoria;
  }
}

function cambiar(cambio: (guardadas: MarcasGuardadas) => MarcasGuardadas): void {
  // Se parte siempre de lo último guardado, por si otra pestaña lo ha cambiado.
  const guardadas = leerMarcas(leerTexto());
  const nuevas = cambio(guardadas);
  if (nuevas === guardadas) return;
  const texto = escribirMarcas(nuevas);
  try {
    localStorage.setItem(CLAVE, texto);
  } catch {
    soloMemoria = true;
    enMemoria = texto;
  }
  oyentes.forEach((avisar) => avisar());
}

function suscribir(avisar: () => void): () => void {
  oyentes.add(avisar);
  window.addEventListener("storage", avisar); // Cambios hechos en otra pestaña.
  return () => {
    oyentes.delete(avisar);
    window.removeEventListener("storage", avisar);
  };
}

/** Marcas de las películas en cartelera, conservadas en este navegador. */
export function useMarcas(peliculas: { id: string }[]) {
  // El servidor no conoce las marcas: la página llega sin ellas y se completan al cargar.
  const texto = useSyncExternalStore(suscribir, leerTexto, () => null);
  const enCartelera = useMemo(() => new Set(peliculas.map(({ id }) => id)), [peliculas]);
  const marcas = useMemo(() => marcasEnCartelera(leerMarcas(texto), enCartelera), [texto, enCartelera]);

  useEffect(() => cambiar((guardadas) => ponerAlDia(guardadas, enCartelera, Date.now())), [enCartelera]);

  return {
    marcas,
    marcar: (id: string, marca: Marca | null) => cambiar((guardadas) => ponerMarca(guardadas, id, marca, Date.now())),
    /** Quita todas, también las que se recuerdan de películas fuera de cartelera. */
    quitarTodas: () => cambiar(() => ({})),
  };
}
