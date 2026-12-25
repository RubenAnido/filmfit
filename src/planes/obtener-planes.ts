import { CINES } from "@/data/cines";
import { aMinutos, deMinutos } from "@/data/fechas";
import type { Cartelera, PaseDeCartelera } from "@/data/horarios";
import { agruparHuecosPorDia, cabeEnHueco, diaDeHueco, MINUTOS_POR_DIA } from "@/engine/huecos";
import { planificar, type Plan } from "@/engine/planificar";
import { finDePelicula } from "@/engine/tiempos";
import { REGLAS_POR_DEFECTO, type Hueco, type Marca, type Minutos } from "@/engine/tipos";
import { TEXTO_FUERA, TEXTO_SIN_PLANES } from "./textos";
import { MAXIMO_DIAS, MAXIMO_HUECOS, MAXIMO_MARCADAS, type PlanVista, type Respuesta, type Tramo } from "./tipos";

/** Quita los pases doblados y las películas que se quedan sin pases. Provisional hasta la HU05. */
export function sinDobladas({ peliculas, pases }: Cartelera): Cartelera {
  const restantes = pases.filter((pase) => pase.version !== "DOBLADA");
  const conPases = new Set(restantes.map((pase) => pase.peliculaId));
  return { peliculas: peliculas.filter((pelicula) => conPases.has(pelicula.id)), pases: restantes };
}

/**
 * Une la pantalla con el motor: valida la solicitud, planifica y prepara el resultado.
 * La solicitud llega del navegador, así que no se da por buena.
 */
export function obtenerPlanes(cartelera: Cartelera, solicitud: unknown): Respuesta {
  const leida = leerSolicitud(solicitud, new Set(cartelera.peliculas.map((p) => p.id)));
  if (typeof leida === "string") return { ok: false, mensaje: leida };

  const { marcas, huecos } = leida;
  const resultado = planificar({
    pases: cartelera.pases,
    marcas,
    huecos,
    cinesPreferidos: CINES.map((cine) => cine.id),
    reglas: REGLAS_POR_DEFECTO,
  });
  if (resultado.sinPlanes) return { ok: false, mensaje: TEXTO_SIN_PLANES[resultado.sinPlanes] };
  return { ok: true, planes: resultado.planes.map((plan) => aVista(plan, cartelera, huecos)) };
}

function leerSolicitud(
  solicitud: unknown,
  peliculas: Set<string>,
): { marcas: Map<string, Marca>; huecos: Hueco[] } | string {
  const incorrecta = "La solicitud no es correcta. Recarga la página y prueba de nuevo.";
  if (!esObjeto(solicitud) || !esObjeto(solicitud.marcas) || !Array.isArray(solicitud.huecos)) {
    return incorrecta;
  }

  const marcas = new Map<string, Marca>();
  for (const [id, marca] of Object.entries(solicitud.marcas)) {
    if (!peliculas.has(id) || (marca !== "imprescindible" && marca !== "me-apetece")) return incorrecta;
    marcas.set(id, marca);
  }
  if (marcas.size > MAXIMO_MARCADAS) return `Puedes marcar ${MAXIMO_MARCADAS} películas como máximo.`;
  if (solicitud.huecos.length > MAXIMO_HUECOS) return `Puedes indicar ${MAXIMO_HUECOS} huecos como máximo.`;

  const huecos: Hueco[] = [];
  for (const hueco of solicitud.huecos as unknown[]) {
    if (!esObjeto(hueco)) return incorrecta;
    const inicio = aMinutos(String(hueco.fecha), String(hueco.inicio));
    const fin = aMinutos(String(hueco.fecha), String(hueco.fin));
    if (inicio === null || fin === null) return "Completa la fecha y las horas de todos los huecos.";
    huecos.push({ inicio, fin: fin < inicio ? fin + MINUTOS_POR_DIA : fin });
  }
  if (agruparHuecosPorDia(huecos).size > MAXIMO_DIAS) {
    return `Los huecos pueden repartirse en ${MAXIMO_DIAS} días como máximo.`;
  }
  return { marcas, huecos };
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}

function aVista(plan: Plan, cartelera: Cartelera, huecos: Hueco[]): PlanVista {
  const titulos = new Map(cartelera.peliculas.map((pelicula) => [pelicula.id, pelicula.titulo]));
  const cines = new Map(CINES.map((cine) => [cine.id, cine.nombre]));
  // El motor devuelve los mismos pases que recibe, sin conocer su versión: se recupera por id.
  const pases = new Map(cartelera.pases.map((pase) => [pase.id, pase]));

  const porDia = new Map<number, PaseDeCartelera[]>();
  for (const { id } of plan.pases) {
    const pase = pases.get(id)!;
    const dia = diaDeHueco(huecos.find((hueco) => cabeEnHueco(pase, hueco))!);
    porDia.set(dia, [...(porDia.get(dia) ?? []), pase]);
  }

  const huecosPorDia = agruparHuecosPorDia(huecos);
  const tramo = (dia: number, desde: Minutos, hasta: Minutos): Tramo => ({
    desde: desde - dia * MINUTOS_POR_DIA,
    hasta: hasta - dia * MINUTOS_POR_DIA,
  });

  return {
    criterios: plan.criterios,
    dias: [...porDia].map(([dia, pasesDelDia]) => ({
      fecha: deMinutos(dia * MINUTOS_POR_DIA).fecha,
      huecos: huecosPorDia.get(dia)!.map((hueco) => tramo(dia, hueco.inicio, hueco.fin)),
      pases: pasesDelDia.map((pase) => ({
        id: pase.id,
        titulo: titulos.get(pase.peliculaId)!,
        cine: cines.get(pase.cineId)!,
        version: pase.version,
        inicio: deMinutos(pase.inicio).hora,
        fin: deMinutos(finDePelicula(pase)).hora,
        tramo: tramo(dia, pase.inicio, finDePelicula(pase)),
      })),
    })),
    imprescindiblesFuera: plan.imprescindiblesFuera.map(({ peliculaId, motivos }) => ({
      titulo: titulos.get(peliculaId)!,
      motivo: motivos.map((motivo) => TEXTO_FUERA[motivo]).join("; "),
    })),
  };
}
