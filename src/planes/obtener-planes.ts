import { CINES } from "@/data/cines";
import { aMinutos, deMinutos } from "@/data/fechas";
import { separarReposicion, type Cartelera, type PaseDeCartelera } from "@/data/horarios";
import { agruparHuecosPorDia, cabeEnHueco, diaDeHueco, MINUTOS_POR_DIA } from "@/engine/huecos";
import { planificar, type Plan } from "@/engine/planificar";
import { finDePelicula } from "@/engine/tiempos";
import { type Hueco, type Marca, type Minutos } from "@/engine/tipos";
import { pasesDePelicula, type DiaDePases } from "./cartelera-vista";
import { cumpleFiltros, FILTROS_POR_DEFECTO, validarFiltros, type Filtros } from "./filtros";
import { estaPendiente, soloPendientes } from "./pendientes";
import { PREFERENCIAS_POR_DEFECTO, reglasDe, validarPreferencias, type Preferencias } from "./preferencias";
import { TEXTO_FIJADO_EMPEZADO, TEXTO_FIJADO_FILTRADO, TEXTO_FUERA, TEXTO_HUECO_PASADO, TEXTO_SIN_PLANES } from "./textos";
import { MAXIMO_DIAS, MAXIMO_HUECOS, MAXIMO_MARCADAS, type PlanVista, type Respuesta, type Tramo } from "./tipos";

/**
 * Une la pantalla con el motor: valida la solicitud, planifica y prepara el resultado.
 * La solicitud llega del navegador, así que no se da por buena.
 *
 * Recibe la cartelera entera: la página puede llevar horas abierta y referirse a pases ya empezados.
 */
export function obtenerPlanes(cartelera: Cartelera, solicitud: unknown, ahora: Minutos): Respuesta {
  const leida = leerSolicitud(solicitud, cartelera);
  if (typeof leida === "string") return { ok: false, mensaje: leida };

  const { marcas, huecos, fijados, quitados, preferencias, filtros } = leida;
  if (huecos.some(({ inicio, fin }) => fin > inicio && fin <= ahora)) return { ok: false, mensaje: TEXTO_HUECO_PASADO };

  const pasesFijados = cartelera.pases.filter((pase) => fijados.has(pase.id) && marcas.has(pase.peliculaId));
  if (pasesFijados.some((pase) => !estaPendiente(pase, ahora))) return { ok: false, mensaje: TEXTO_FIJADO_EMPEZADO };
  if (pasesFijados.some((pase) => !cumpleFiltros(pase, filtros))) return { ok: false, mensaje: TEXTO_FIJADO_FILTRADO };

  // El motor no conoce ni la hora ni los filtros: recibe solo los pases que valen.
  const pases = cartelera.pases.filter((pase) => estaPendiente(pase, ahora) && cumpleFiltros(pase, filtros));

  const resultado = planificar({
    pases,
    marcas,
    huecos,
    cinesPreferidos: preferencias.cines,
    reglas: reglasDe(preferencias),
    fijados,
    quitados,
  });
  if (resultado.sinPlanes) return { ok: false, mensaje: TEXTO_SIN_PLANES[resultado.sinPlanes] };
  return { ok: true, planes: resultado.planes.map((plan) => aVista(plan, cartelera, huecos)) };
}

/** Pases de una película que caben en los huecos, para cambiar uno por otro. */
export function obtenerAlternativas(
  cartelera: Cartelera,
  peliculaId: string,
  solicitados: unknown,
  ahora: Minutos,
): DiaDePases[] {
  const huecos = leerHuecos(solicitados);
  if (typeof huecos === "string") return [];
  const pendientes = soloPendientes(cartelera, ahora);
  const pases = pendientes.pases.filter((pase) => huecos.some((hueco) => cabeEnHueco(pase, hueco)));
  return pasesDePelicula({ ...pendientes, pases }, peliculaId);
}

const INCORRECTA = "La solicitud no es correcta. Recarga la página y prueba de nuevo.";

interface SolicitudLeida {
  marcas: Map<string, Marca>;
  huecos: Hueco[];
  fijados: Set<string>;
  quitados: Set<string>;
  preferencias: Preferencias;
  filtros: Filtros;
}

/** Devuelve la solicitud validada o, si no es correcta, el mensaje para el usuario. */
function leerSolicitud(solicitud: unknown, cartelera: Cartelera): SolicitudLeida | string {
  if (!esObjeto(solicitud) || !esObjeto(solicitud.marcas)) return INCORRECTA;

  const peliculas = new Set(cartelera.peliculas.map((pelicula) => pelicula.id));
  const marcas = new Map<string, Marca>();
  for (const [id, marca] of Object.entries(solicitud.marcas)) {
    if (!peliculas.has(id) || (marca !== "imprescindible" && marca !== "me-apetece")) return INCORRECTA;
    marcas.set(id, marca);
  }
  if (marcas.size > MAXIMO_MARCADAS) return `Puedes marcar ${MAXIMO_MARCADAS} películas como máximo.`;

  const huecos = leerHuecos(solicitud.huecos);
  if (typeof huecos === "string") return huecos;

  const pases = new Set(cartelera.pases.map((pase) => pase.id));
  const fijados = leerPases(solicitud.fijados, pases);
  const quitados = leerPases(solicitud.quitados, pases);
  const preferencias =
    solicitud.preferencias === undefined ? PREFERENCIAS_POR_DEFECTO : validarPreferencias(solicitud.preferencias);
  const filtros = solicitud.filtros === undefined ? FILTROS_POR_DEFECTO : validarFiltros(solicitud.filtros);
  if (!fijados || !quitados || !preferencias || !filtros) return INCORRECTA;
  return { marcas, huecos, fijados, quitados, preferencias, filtros };
}

/** Huecos validados o, si no son correctos, el mensaje para el usuario. */
function leerHuecos(solicitados: unknown): Hueco[] | string {
  if (!Array.isArray(solicitados)) return INCORRECTA;
  if (solicitados.length > MAXIMO_HUECOS) return `Puedes indicar ${MAXIMO_HUECOS} franjas como máximo.`;

  const huecos: Hueco[] = [];
  for (const hueco of solicitados as unknown[]) {
    if (!esObjeto(hueco)) return INCORRECTA;
    const inicio = aMinutos(String(hueco.fecha), String(hueco.inicio));
    const fin = aMinutos(String(hueco.fecha), String(hueco.fin));
    if (inicio === null || fin === null) return "Completa la fecha y las horas de todas las franjas.";
    huecos.push({ inicio, fin: fin < inicio ? fin + MINUTOS_POR_DIA : fin });
  }
  if (agruparHuecosPorDia(huecos).size > MAXIMO_DIAS) {
    return `Las franjas pueden repartirse en ${MAXIMO_DIAS} días como máximo.`;
  }
  return huecos;
}

/** Lista opcional de pases; null si no es una lista o alguno no está en la cartelera. */
function leerPases(lista: unknown, pases: Set<string>): Set<string> | null {
  if (lista === undefined) return new Set();
  if (!Array.isArray(lista) || !lista.every((id) => pases.has(id))) return null;
  return new Set(lista);
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}

function aVista(plan: Plan, cartelera: Cartelera, huecos: Hueco[]): PlanVista {
  const titulos = new Map(cartelera.peliculas.map((pelicula) => [pelicula.id, separarReposicion(pelicula.titulo).titulo]));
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
        peliculaId: pase.peliculaId,
        titulo: titulos.get(pase.peliculaId)!,
        cine: cines.get(pase.cineId)!,
        version: pase.version,
        fecha: deMinutos(pase.inicio).fecha,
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
