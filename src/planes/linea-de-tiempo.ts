import type { DiaVista, PaseVista, Tramo } from "./tipos";

/** Horas en punto que abarcan todos los huecos de los días indicados. */
export function calcularEje(dias: DiaVista[]): Tramo {
  const huecos = dias.flatMap((dia) => dia.huecos);
  return {
    desde: Math.floor(Math.min(...huecos.map((h) => h.desde)) / 60) * 60,
    hasta: Math.ceil(Math.max(...huecos.map((h) => h.hasta)) / 60) * 60,
  };
}

/** Marcas del eje, una por hora: "18", "19"… "00", "01". */
export function horasDelEje(eje: Tramo): { minuto: number; texto: string }[] {
  const total = (eje.hasta - eje.desde) / 60 + 1;
  return Array.from({ length: total }, (_, i) => {
    const minuto = eje.desde + i * 60;
    return { minuto, texto: String((minuto / 60) % 24).padStart(2, "0") };
  });
}

/** Posición y anchura de un tramo dentro del eje, en porcentaje. */
export function situar(tramo: Tramo, eje: Tramo): { left: string; width: string } {
  const total = eje.hasta - eje.desde;
  return {
    left: `${((tramo.desde - eje.desde) / total) * 100}%`,
    width: `${((tramo.hasta - tramo.desde) / total) * 100}%`,
  };
}

/** Tiempo libre entre un pase y el siguiente. `pases` debe venir por orden de hora. */
export function esperas(pases: PaseVista[]): { tramo: Tramo; texto: string }[] {
  return pases.slice(1).map((pase, i) => {
    const anterior = pases[i]!;
    const tramo = { desde: anterior.tramo.hasta, hasta: pase.tramo.desde };
    const cambio = pase.cine === anterior.cine ? "" : " · cambio de cine";
    return { tramo, texto: `${formatearDuracion(tramo.hasta - tramo.desde)}${cambio}` };
  });
}

export function formatearDuracion(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}
