import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { crearAlmacenAzure } from "./almacen-azure";

const CONTENEDOR = "https://ejemplo.blob.core.windows.net/horarios";
const IDENTIDAD = { direccion: "http://localhost:42356/msi/token", cabecera: "secreta", cliente: "abc" };

/** Imita la identidad y el almacén de Azure. */
function azure() {
  let guardado: { texto: string; etiqueta: string } | null = null;
  const estado = {
    permisos: 0,
    descargas: 0,
    /** Respuestas que se dan, por orden, antes de las normales. */
    fallos: [] as (Response | Error)[],
    contenedor: true,
    duracionMs: 3_600_000,
  };
  const pedir = vi.fn(async (direccion: string | URL | Request, opciones?: RequestInit) => {
    const fallo = estado.fallos.shift();
    if (fallo instanceof Error) throw fallo;
    if (fallo) return fallo;

    const cabeceras = new Headers(opciones?.headers);
    const url = new URL(String(direccion));
    if (url.origin === "http://localhost:42356") {
      expect(cabeceras.get("X-IDENTITY-HEADER")).toBe("secreta");
      expect(Object.fromEntries(url.searchParams)).toEqual({
        "api-version": "2019-08-01",
        resource: "https://storage.azure.com/",
        client_id: "abc",
      });
      estado.permisos++;
      const caduca = Math.floor((Date.now() + estado.duracionMs) / 1000);
      return Response.json({ access_token: `permiso-${estado.permisos}`, expires_on: String(caduca) });
    }

    expect(url.href).toBe(`${CONTENEDOR}/cartelera.json`);
    expect(cabeceras.get("Authorization")).toBe(`Bearer permiso-${estado.permisos}`);
    if (!estado.contenedor) return error(404, "ContainerNotFound");
    if (opciones?.method === "PUT") {
      expect(cabeceras.get("x-ms-blob-type")).toBe("BlockBlob");
      guardado = { texto: String(opciones.body), etiqueta: `"${Math.random()}"` };
      return new Response(null, { status: 201 });
    }
    if (!guardado) return error(404, "BlobNotFound");
    if (cabeceras.get("If-None-Match") === guardado.etiqueta) return new Response(null, { status: 304 });
    estado.descargas++;
    return new Response(guardado.texto, { headers: { etag: guardado.etiqueta } });
  });
  return { estado, pedir, almacen: crearAlmacenAzure(CONTENEDOR, IDENTIDAD, pedir as typeof fetch) };
}
const error = (status: number, codigo: string) => new Response("", { status, headers: { "x-ms-error-code": codigo } });

beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 100 }));
afterEach(() => void vi.useRealTimers());

test("sin nada guardado devuelve null, y después lo último que se guarda", async () => {
  const { almacen } = azure();
  expect(await almacen.leer()).toBeNull();
  await almacen.guardar("uno, con ñ");
  expect(await almacen.leer()).toBe("uno, con ñ");
  await almacen.guardar("dos");
  expect(await almacen.leer()).toBe("dos");
});

test("si no ha cambiado, no se vuelve a descargar ni a pedir permiso", async () => {
  const { almacen, estado } = azure();
  await almacen.guardar("uno");
  for (let i = 0; i < 3; i++) expect(await almacen.leer()).toBe("uno");
  expect(estado).toMatchObject({ descargas: 1, permisos: 1 });
});

test("el permiso se renueva antes de caducar", async () => {
  const { almacen, estado } = azure();
  await almacen.guardar("uno");
  vi.setSystemTime(Date.now() + estado.duracionMs - 4 * 60_000);
  expect(await almacen.leer()).toBe("uno");
  expect(estado.permisos).toBe(2);
});

test("repite los fallos pasajeros", async () => {
  const { almacen, estado } = azure();
  estado.fallos = [new TypeError("sin red"), new Response("", { status: 503 })];
  await almacen.guardar("uno");
  estado.fallos = [new Response("", { status: 500 })];
  expect(await almacen.leer()).toBe("uno");
});

test("si no se recupera, da error en vez de fingir que no hay nada", async () => {
  const { almacen, estado } = azure();
  await almacen.guardar("uno");
  estado.fallos = Array.from({ length: 3 }, () => new Response("", { status: 503 }));
  await expect(almacen.leer()).rejects.toThrow("Almacén de Azure: error 503.");
  expect(await almacen.leer()).toBe("uno");
});

test("sin acceso o sin contenedor da error, sin repetir", async () => {
  const { almacen, estado, pedir } = azure();
  await almacen.guardar("uno");
  pedir.mockClear();
  estado.fallos = [error(403, "AuthorizationPermissionMismatch")];
  await expect(almacen.leer()).rejects.toThrow("error 403 (AuthorizationPermissionMismatch)");
  expect(pedir).toHaveBeenCalledOnce();
  estado.contenedor = false;
  await expect(almacen.leer()).rejects.toThrow("error 404 (ContainerNotFound)");
  await expect(almacen.guardar("dos")).rejects.toThrow("error 404 (ContainerNotFound)");
});

test("los errores no muestran ni la clave ni el permiso", async () => {
  const { almacen, estado } = azure();
  estado.fallos = Array.from({ length: 3 }, () => new Error("http://localhost secreta permiso-1"));
  await expect(almacen.leer()).rejects.toThrow(/^Identidad de Azure: no responde\.$/);
});

test("las lecturas simultáneas comparten una sola descarga", async () => {
  const { almacen, estado, pedir } = azure();
  await almacen.guardar("uno");
  pedir.mockClear();
  expect(await Promise.all([almacen.leer(), almacen.leer(), almacen.leer()])).toEqual(["uno", "uno", "uno"]);
  expect(pedir).toHaveBeenCalledOnce();
  expect(estado.descargas).toBe(1);
  // Si falla, el error llega a todas y la siguiente lo intenta de nuevo.
  estado.fallos = [error(403, "X")];
  const resultados = await Promise.allSettled([almacen.leer(), almacen.leer()]);
  expect(resultados.map(({ status }) => status)).toEqual(["rejected", "rejected"]);
  expect(await almacen.leer()).toBe("uno");
});

test("después de guardar no se espera a una lectura anterior, que puede traer lo antiguo", async () => {
  const { almacen, pedir } = azure();
  await almacen.guardar("antiguo");
  const normal = pedir.getMockImplementation()!;
  let soltar = () => {};
  const espera = new Promise<void>((seguir) => (soltar = seguir));
  pedir.mockImplementationOnce(async (...datos) => {
    const respuesta = await normal(...datos);
    await espera;
    return respuesta;
  });
  const lenta = almacen.leer();
  await vi.waitFor(() => expect(pedir).toHaveBeenCalledTimes(3));
  await almacen.guardar("nuevo");
  expect(await almacen.leer()).toBe("nuevo");
  soltar();
  expect(await lenta).toBe("antiguo");
  expect(await almacen.leer()).toBe("nuevo");
});
