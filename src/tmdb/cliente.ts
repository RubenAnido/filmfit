import { esFecha } from "@/data/fechas";
import { esCartel, esCodigoDePais } from "@/data/idiomas";
import type { FichaTmdb } from "./emparejar";

export interface ClienteTmdb {
  /** Números de las primeras películas encontradas, de más a menos parecida. */
  buscar: (titulo: string) => Promise<number[]>;
  /** null si no existe. */
  ficha: (id: number) => Promise<FichaTmdb | null>;
}

const DIRECCION = "https://api.themoviedb.org/3";
const MAXIMO_CANDIDATAS = 5;
const ESPERA_MAXIMA_MS = 15_000;

/** Los errores llevan un mensaje para el usuario y nunca incluyen la clave. */
export class ErrorDeTmdb extends Error {}

/** Acepta las dos claves que da TMDB: la corta («API Key») y la larga («API Read Access Token»). */
export function crearCliente(clave: string, pedir: typeof fetch = fetch): ClienteTmdb {
  const esCorta = /^[0-9a-f]{32}$/i.test(clave);

  async function consultar(ruta: string, parametros: Record<string, string>): Promise<unknown> {
    const direccion = new URL(`${DIRECCION}${ruta}`);
    direccion.search = new URLSearchParams({
      language: "es-ES",
      ...parametros,
      ...(esCorta && { api_key: clave }),
    }).toString();

    for (let intento = 1; ; intento++) {
      let respuesta: Response;
      try {
        respuesta = await pedir(direccion, {
          headers: { Accept: "application/json", ...(!esCorta && { Authorization: `Bearer ${clave}` }) },
          signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
        });
      } catch {
        // No se incluye el error original: podría contener la dirección, y en ella la clave.
        throw new ErrorDeTmdb("No se puede conectar con TMDB. Comprueba la conexión y prueba de nuevo.");
      }
      if (respuesta.ok) return respuesta.json();
      if (respuesta.status === 404) return null;
      if (respuesta.status === 401) throw new ErrorDeTmdb("TMDB rechaza la clave. Revisa TMDB_CLAVE.");
      if (respuesta.status === 429 && intento < 3) {
        // TMDB pide ir más despacio e indica cuánto esperar.
        const segundos = Math.min(Number(respuesta.headers.get("Retry-After")) || 1, 30);
        await new Promise((seguir) => setTimeout(seguir, segundos * 1000));
        continue;
      }
      throw new ErrorDeTmdb(`TMDB responde con el error ${respuesta.status}. Prueba más tarde.`);
    }
  }

  return {
    async buscar(titulo) {
      const datos = (await consultar("/search/movie", { query: titulo, include_adult: "false" })) as {
        results?: { id: number }[];
      } | null;
      return (datos?.results ?? []).slice(0, MAXIMO_CANDIDATAS).map(({ id }) => id);
    },
    async ficha(id) {
      const datos = (await consultar(`/movie/${id}`, { append_to_response: "credits,release_dates" })) as {
        title?: string;
        original_title?: string;
        original_language?: string;
        origin_country?: string[];
        release_date?: string;
        release_dates?: EstrenosPorPais;
        overview?: string;
        genres?: { name: string }[];
        poster_path?: string | null;
        credits?: { crew?: { job: string; name: string }[] };
      } | null;
      if (!datos) return null;
      return {
        id,
        titulo: datos.title ?? "",
        tituloOriginal: datos.original_title ?? "",
        idioma: datos.original_language ?? "",
        // No los de producción: incluyen a quien solo pone dinero.
        paises: (datos.origin_country ?? []).filter(esCodigoDePais),
        estreno: fechaOVacia(datos.release_date),
        estrenoEnEspana: estrenoEnEspana(datos.release_dates),
        argumento: datos.overview?.trim() ?? "",
        generos: (datos.genres ?? []).map(({ name }) => name),
        directores: (datos.credits?.crew ?? []).filter(({ job }) => job === "Director").map(({ name }) => name),
        cartel: esCartel(datos.poster_path) ? datos.poster_path : null,
      };
    },
  };
}

interface EstrenosPorPais {
  results?: { iso_3166_1: string; release_dates: { type: number; release_date: string }[] }[];
}

/** El primero en cines o, si no lo hay, el primero limitado a unas pocas salas. No cuentan preestrenos ni festivales. */
function estrenoEnEspana(estrenos: EstrenosPorPais | undefined): string {
  const enEspana = estrenos?.results?.find(({ iso_3166_1 }) => iso_3166_1 === "ES")?.release_dates ?? [];
  const primero = (tipo: number) =>
    enEspana
      .filter(({ type }) => type === tipo)
      .map(({ release_date }) => fechaOVacia(release_date))
      .filter(Boolean)
      .sort()[0];
  return primero(EN_CINES) ?? primero(LIMITADO) ?? "";
}

/** Tipos de estreno de TMDB. */
const LIMITADO = 2;
const EN_CINES = 3;

/** AAAA-MM-DD, aunque llegue con hora. */
function fechaOVacia(texto: string | undefined): string {
  const fecha = texto?.slice(0, 10) ?? "";
  return esFecha(fecha) ? fecha : "";
}
