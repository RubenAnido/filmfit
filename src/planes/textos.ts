import type { ImprescindibleFuera, MotivoSinPlanes } from "@/engine/planificar";

export const TEXTO_SIN_PLANES: Record<MotivoSinPlanes, string> = {
  "fin-no-posterior": "Hay una franja que termina a la misma hora a la que empieza.",
  solapados: "Hay franjas que se solapan. Ajusta sus horas.",
  "sin-huecos": "Añade al menos una franja.",
  "sin-marcadas": "Marca al menos una película.",
  "marcadas-sin-pases": "A las películas marcadas no les quedan pases con tus filtros. Cámbialos o marca otras.",
  "ningun-pase-en-huecos":
    "Ningún pase de las películas marcadas cabe en tu disponibilidad. Prueba a ampliarla o a marcar más películas.",
  "maximo-diario": "El máximo de películas por día es 0.",
  quitados: "Has quitado todos los pases que cabían en tu disponibilidad. Recupera alguno.",
  "fijados-fuera-de-hueco": "Hay un pase fijado que no cabe en tu disponibilidad. Suéltalo o amplía la franja.",
  "fijados-repetida": "Has fijado dos pases de la misma película. Suelta uno.",
  "fijados-maximo-diario": "Has fijado más películas en un día de las permitidas. Suelta alguna.",
  "fijados-sin-margen": "No da tiempo a ver juntos los pases que has fijado. Suelta alguno.",
  "fijados-sin-comida": "Los pases que has fijado no dejan tiempo para comer. Suelta alguno.",
  "fijados-sin-cena": "Los pases que has fijado no dejan tiempo para cenar. Suelta alguno.",
};

export const TEXTO_FUERA: Record<ImprescindibleFuera["motivos"][number], string> = {
  "sin-pases": "no le quedan pases con tus filtros",
  quitados: "has quitado los pases que cabían en tu disponibilidad",
  "fuera-de-hueco": "ningún pase cabe en tu disponibilidad",
  "sin-margen": "no da tiempo a verla junto a las demás",
  "maximo-diario": "se superaría el máximo de películas por día",
  "sin-comida": "no dejaría tiempo para comer",
  "sin-cena": "no dejaría tiempo para cenar",
  repetida: "ya está en el plan",
};

export const TEXTO_FIJADO_FILTRADO = "Hay un pase fijado que tus filtros excluyen. Suéltalo o cambia los filtros.";
export const TEXTO_FIJADO_EMPEZADO = "Hay un pase fijado que ya ha empezado. Suéltalo.";

export const TEXTO_HUECO_PASADO = "Hay una franja que ya ha terminado. Cámbiala o quítala.";
