import { readFileSync } from "node:fs";
import { join } from "node:path";
import { leerHorarios, type Cartelera } from "./horarios";

let cartelera: Cartelera | undefined;

/** Cartelera ficticia. Solo se puede usar en el servidor; se lee una vez y se conserva en memoria. */
export function cargarDemo(): Cartelera {
  if (!cartelera) {
    const lectura = leerHorarios(readFileSync(join(process.cwd(), "data", "demo", "horarios.csv"), "utf8"));
    if (!lectura.ok) {
      const { linea, mensaje } = lectura.errores[0]!;
      throw new Error(`Datos de demostración incorrectos, línea ${linea}: ${mensaje}`);
    }
    cartelera = lectura.cartelera;
  }
  return cartelera;
}
