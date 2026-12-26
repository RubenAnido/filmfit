import { useMemo, useSyncExternalStore } from "react";
import { escribirPreferencias, leerPreferencias, type Preferencias } from "@/planes/preferencias";
import { crearAlmacen } from "./almacen";

const almacen = crearAlmacen("filmfit:preferencias");

/** Preferencias conservadas en este navegador. */
export function usePreferencias() {
  // El servidor no las conoce: la página llega con las de por defecto y se completan al cargar.
  const texto = useSyncExternalStore(almacen.suscribir, almacen.leer, () => null);
  const preferencias = useMemo(() => leerPreferencias(texto), [texto]);
  return {
    preferencias,
    guardarPreferencias: (nuevas: Preferencias) => almacen.guardar(escribirPreferencias(nuevas)),
  };
}
