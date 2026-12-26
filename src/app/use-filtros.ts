import { useMemo, useSyncExternalStore } from "react";
import { escribirFiltros, leerFiltros, type Filtros } from "@/planes/filtros";
import { crearAlmacen } from "./almacen";

const almacen = crearAlmacen("filmfit:filtros");

/** Filtros de idioma y cine, conservados en este navegador. */
export function useFiltros() {
  const texto = useSyncExternalStore(almacen.suscribir, almacen.leer, () => null);
  const filtros = useMemo(() => leerFiltros(texto), [texto]);
  return { filtros, guardarFiltros: (nuevos: Filtros) => almacen.guardar(escribirFiltros(nuevos)) };
}
