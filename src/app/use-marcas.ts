import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { Marca } from "@/engine/tipos";
import { escribirMarcas, leerMarcas, marcasEnCartelera, ponerAlDia, ponerMarca, type MarcasGuardadas } from "@/planes/marcas";
import { crearAlmacen } from "./almacen";

const almacen = crearAlmacen("filmfit:marcas");

function cambiar(cambio: (guardadas: MarcasGuardadas) => MarcasGuardadas): void {
  // Se parte siempre de lo último guardado, por si otra pestaña lo ha cambiado.
  const guardadas = leerMarcas(almacen.leer());
  const nuevas = cambio(guardadas);
  if (nuevas !== guardadas) almacen.guardar(escribirMarcas(nuevas));
}

/** Marcas de las películas en cartelera, conservadas en este navegador. */
export function useMarcas(peliculas: { id: string }[]) {
  // El servidor no conoce las marcas: la página llega sin ellas y se completan al cargar.
  const texto = useSyncExternalStore(almacen.suscribir, almacen.leer, () => null);
  const enCartelera = useMemo(() => new Set(peliculas.map(({ id }) => id)), [peliculas]);
  const marcas = useMemo(() => marcasEnCartelera(leerMarcas(texto), enCartelera), [texto, enCartelera]);

  useEffect(() => cambiar((guardadas) => ponerAlDia(guardadas, enCartelera, Date.now())), [enCartelera]);

  return marcas;
}

export function marcar(id: string, marca: Marca | null): void {
  cambiar((guardadas) => ponerMarca(guardadas, id, marca, Date.now()));
}

/** Quita todas, también las que se recuerdan de películas fuera de cartelera. */
export function quitarMarcas(): void {
  cambiar(() => ({}));
}
