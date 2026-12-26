import type { Almacen } from "./almacen";

/** Datos con los que Azure deja que la aplicación pida permisos temporales, sin contraseñas. */
export interface Identidad {
  direccion: string;
  cabecera: string;
  cliente: string;
}

const RECURSO = "https://storage.azure.com/";
const VERSION_DE_ALMACEN = "2023-11-03";
const ESPERA_MAXIMA_MS = 10_000;
const INTENTOS = 3;
/** Se renueva un poco antes de que caduque. */
const MARGEN_MS = 5 * 60_000;

/**
 * Guarda en un contenedor privado de Azure Storage. Usa directamente su API: son dos operaciones,
 * y las bibliotecas oficiales harían más lento el arranque, que ocurre en casi todas las visitas.
 *
 * @param contenedor dirección del contenedor, sin barra final
 */
export function crearAlmacenAzure(contenedor: string, identidad: Identidad, pedir: typeof fetch = fetch): Almacen {
  const fichero = `${contenedor}/cartelera.json`;
  let permiso: { valor: string; caduca: number } | undefined;
  let leido: { etiqueta: string; texto: string } | undefined;
  /** Lectura sin terminar: quien pida lo mismo mientras tanto espera a esta. */
  let enCurso: Promise<string | null> | undefined;

  /** Repite los fallos pasajeros, que son normales cuando la aplicación acaba de arrancar. */
  async function insistir(que: string, direccion: string | URL, opciones: RequestInit): Promise<Response> {
    for (let intento = 1; ; intento++) {
      let motivo: string;
      try {
        const signal = AbortSignal.timeout(ESPERA_MAXIMA_MS);
        const respuesta = await pedir(direccion, { ...opciones, cache: "no-store", signal });
        if (respuesta.status < 500 && respuesta.status !== 429) return respuesta;
        motivo = `error ${respuesta.status}`;
      } catch {
        motivo = "no responde";
      }
      if (intento === INTENTOS) throw new Error(`${que}: ${motivo}.`);
      await new Promise((seguir) => setTimeout(seguir, 300 * intento));
    }
  }

  async function obtenerPermiso(): Promise<string> {
    if (permiso && permiso.caduca - MARGEN_MS > Date.now()) return permiso.valor;
    const direccion = new URL(identidad.direccion);
    direccion.searchParams.set("api-version", "2019-08-01");
    direccion.searchParams.set("resource", RECURSO);
    direccion.searchParams.set("client_id", identidad.cliente);
    const respuesta = await insistir("Identidad de Azure", direccion, {
      headers: { "X-IDENTITY-HEADER": identidad.cabecera },
    });
    if (!respuesta.ok) throw new Error(`Identidad de Azure: error ${respuesta.status}.`);
    const { access_token, expires_on } = (await respuesta.json()) as { access_token: string; expires_on: string };
    permiso = { valor: access_token, caduca: Number(expires_on) * 1000 };
    return access_token;
  }

  async function operar(opciones: RequestInit & { headers?: Record<string, string> }): Promise<Response> {
    const headers = {
      ...opciones.headers,
      Authorization: `Bearer ${await obtenerPermiso()}`,
      "x-ms-version": VERSION_DE_ALMACEN,
      "x-ms-date": new Date().toUTCString(),
    };
    return insistir("Almacén de Azure", fichero, { ...opciones, headers });
  }

  function comprobar(respuesta: Response) {
    if (respuesta.ok) return;
    // El código (por ejemplo, AuthorizationPermissionMismatch) no contiene datos privados.
    const codigo = respuesta.headers.get("x-ms-error-code") ?? "sin código";
    throw new Error(`Almacén de Azure: error ${respuesta.status} (${codigo}).`);
  }

  async function descargar(): Promise<string | null> {
    // Solo se descarga si ha cambiado: Azure responde 304 si la etiqueta es la misma.
    const anterior = leido;
    const respuesta = await operar({ headers: anterior ? { "If-None-Match": anterior.etiqueta } : {} });
    if (respuesta.status === 304 && anterior) return anterior.texto;
    // Que falte el contenedor, en cambio, es un error de configuración.
    if (respuesta.status === 404 && respuesta.headers.get("x-ms-error-code") === "BlobNotFound") return null;
    comprobar(respuesta);
    const texto = await respuesta.text();
    const etiqueta = respuesta.headers.get("etag");
    leido = etiqueta ? { etiqueta, texto } : undefined;
    return texto;
  }

  return {
    leer() {
      if (enCurso) return enCurso;
      const lectura = descargar().finally(() => {
        if (enCurso === lectura) enCurso = undefined;
      });
      enCurso = lectura;
      return lectura;
    },
    async guardar(texto) {
      try {
        comprobar(
          await operar({
            method: "PUT",
            headers: { "x-ms-blob-type": "BlockBlob", "Content-Type": "application/json; charset=utf-8" },
            body: texto,
          }),
        );
      } finally {
        // Una lectura empezada antes puede traer lo antiguo: las siguientes no deben esperarla.
        enCurso = undefined;
      }
    },
  };
}
