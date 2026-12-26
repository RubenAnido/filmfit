import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Almacen } from "./almacen";

/** Guarda en una carpeta. En Azure no serviría: el disco de la aplicación se borra al apagarse. */
export function crearAlmacenLocal(carpeta: string): Almacen {
  const fichero = join(/* turbopackIgnore: true */ carpeta, "cartelera.json");
  return {
    async leer() {
      try {
        return await readFile(/* turbopackIgnore: true */ fichero, "utf8");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
    async guardar(texto) {
      await mkdir(carpeta, { recursive: true });
      // Primero en otro fichero: si se interrumpe, no se pierde lo que había.
      await writeFile(`${fichero}.nuevo`, texto);
      await rename(`${fichero}.nuevo`, fichero);
    },
  };
}
