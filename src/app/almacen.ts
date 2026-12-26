/** Un texto conservado en este navegador, al día entre pestañas. */
export interface Almacen {
  leer: () => string | null;
  guardar: (texto: string) => void;
  /** Avisa de cada cambio, también de los hechos en otra pestaña. Devuelve cómo dejar de avisar. */
  suscribir: (avisar: () => void) => () => void;
}

export function crearAlmacen(clave: string): Almacen {
  // Si el navegador no permite guardar, todo funciona igual hasta cerrar la página.
  let enMemoria: string | null = null;
  let soloMemoria = false;
  const oyentes = new Set<() => void>();

  return {
    leer() {
      if (soloMemoria) return enMemoria;
      try {
        return localStorage.getItem(clave);
      } catch {
        return enMemoria;
      }
    },
    guardar(texto) {
      try {
        localStorage.setItem(clave, texto);
      } catch {
        soloMemoria = true;
        enMemoria = texto;
      }
      oyentes.forEach((avisar) => avisar());
    },
    suscribir(avisar) {
      oyentes.add(avisar);
      window.addEventListener("storage", avisar);
      return () => {
        oyentes.delete(avisar);
        window.removeEventListener("storage", avisar);
      };
    },
  };
}
