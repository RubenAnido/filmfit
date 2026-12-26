export interface FilaCsv {
  /** Línea del fichero en la que empieza la fila, desde 1. */
  linea: number;
  campos: string[];
}

/**
 * Separa un CSV en filas y campos. Admite comas, saltos de línea y comillas dobles ("")
 * dentro de los textos entrecomillados. Devuelve la línea del error si unas comillas
 * no se cierran o están mal colocadas.
 */
export function separarCsv(texto: string): { filas: FilaCsv[] } | { lineaConError: number } {
  const contenido = texto.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const filas: FilaCsv[] = [];
  let campos: string[] = [];
  let linea = 1;
  let lineaInicial = 1;
  let i = 0;

  while (i < contenido.length) {
    let campo = "";
    if (contenido[i] === '"') {
      const lineaComillas = linea;
      i++;
      while (contenido[i] !== '"' || contenido[i + 1] === '"') {
        if (i >= contenido.length) return { lineaConError: lineaComillas };
        if (contenido[i] === '"') i++; // "" representa una comilla
        if (contenido[i] === "\n") linea++;
        campo += contenido[i++];
      }
      i++;
      if (i < contenido.length && contenido[i] !== "," && contenido[i] !== "\n") {
        return { lineaConError: linea };
      }
    } else {
      const inicio = i;
      while (i < contenido.length && contenido[i] !== "," && contenido[i] !== "\n") {
        if (contenido[i] === '"') return { lineaConError: linea };
        i++;
      }
      campo = contenido.slice(inicio, i);
    }
    campos.push(campo);

    if (contenido[i] === ",") {
      i++;
      // Una coma al final del fichero deja un último campo vacío.
      if (i < contenido.length) continue;
      campos.push("");
    }
    if (campos.length > 1 || campos[0] !== "") filas.push({ linea: lineaInicial, campos });
    campos = [];
    i++;
    linea++;
    lineaInicial = linea;
  }
  return { filas };
}

/** Operación inversa de `separarCsv`. */
export function escribirCsv(filas: string[][]): string {
  const campo = (texto: string) => (/[",\r\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto);
  return filas.map((fila) => `${fila.map(campo).join(",")}\n`).join("");
}
