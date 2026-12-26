import type { Version } from "@/data/horarios";

/** En el orden en que se muestran. */
export const VERSIONES: Version[] = ["VOSE", "VO", "ESPAÑOLA", "EN_ESPAÑOL", "SIN_MARCA", "DOBLADA"];

/** Nombre para elegirla en los filtros. */
export const NOMBRE_VERSION: Record<Version, string> = {
  VOSE: "VOSE",
  VO: "VO",
  ESPAÑOLA: "Española",
  EN_ESPAÑOL: "En español",
  SIN_MARCA: "Sin identificar",
  DOBLADA: "Doblada",
};

/** Etiqueta de un pase; vacía si no se sabe cómo se proyecta. */
export function etiquetaDeVersion(version: Version): string {
  return version === "SIN_MARCA" ? "" : NOMBRE_VERSION[version];
}
