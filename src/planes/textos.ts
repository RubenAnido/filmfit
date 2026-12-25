import type { ImprescindibleFuera, MotivoSinPlanes } from "@/engine/planificar";

export const TEXTO_SIN_PLANES: Record<MotivoSinPlanes, string> = {
  "fin-no-posterior": "Hay un hueco que termina a la misma hora a la que empieza.",
  solapados: "Hay huecos que se solapan. Ajusta sus horas.",
  "sin-huecos": "Añade al menos un hueco.",
  "sin-marcadas": "Marca al menos una película.",
  "marcadas-sin-pases": "Las películas marcadas no tienen pases en esta cartelera.",
  "ningun-pase-en-huecos":
    "Ningún pase de las películas marcadas cabe en tus huecos. Prueba a ampliarlos o a marcar más películas.",
  "maximo-diario": "El máximo de películas por día es 0.",
};

export const TEXTO_FUERA: Record<ImprescindibleFuera["motivos"][number], string> = {
  "sin-pases": "no tiene pases en esta cartelera",
  "fuera-de-hueco": "ningún pase cabe en tus huecos",
  "sin-margen": "no da tiempo a verla junto a las demás",
  "maximo-diario": "se superaría el máximo de películas por día",
  "sin-comida": "no dejaría tiempo para comer",
  "sin-cena": "no dejaría tiempo para cenar",
  repetida: "ya está en el plan",
};
