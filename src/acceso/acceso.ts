/** Quién hace la petición, según el inicio de sesión de Azure. El nombre puede faltar: es "". */
export type Acceso =
  /** Sin configurar: no se ofrece entrar y nadie es propietario. */
  | { tipo: "desactivado" }
  | { tipo: "visitante" }
  /** Ha entrado con una cuenta que no es la del propietario. */
  | { tipo: "ajeno"; nombre: string }
  | { tipo: "propietario"; nombre: string };

/**
 * Azure pone estas cabeceras después de comprobar la sesión y no deja que lleguen desde fuera.
 * Sin ese filtro cualquiera podría escribirlas: por eso no se leen si no se ha configurado un
 * propietario, algo que solo se debe hacer junto con la autenticación de Azure.
 *
 * @param propietario número de la cuenta de GitHub. El nombre no sirve: se puede cambiar, y
 * otra persona podría quedarse con el antiguo.
 */
export function leerAcceso(cabeceras: Pick<Headers, "get">, propietario: string | undefined): Acceso {
  if (!propietario || !/^[1-9]\d*$/.test(propietario)) return { tipo: "desactivado" };

  const id = cabeceras.get("x-ms-client-principal-id");
  if (!id) return { tipo: "visitante" };

  const nombre = leerNombre(cabeceras);
  // El mismo número en otro proveedor sería otra persona.
  const esDeGitHub = cabeceras.get("x-ms-client-principal-idp") === "github";
  return { tipo: esDeGitHub && id === propietario ? "propietario" : "ajeno", nombre };
}

/**
 * Solo para mostrarlo: nunca decide el permiso. Quien no ha puesto su nombre en el perfil de
 * GitHub llega sin él, así que se usa su nombre de usuario, que va entre los demás datos.
 */
function leerNombre(cabeceras: Pick<Headers, "get">): string {
  const nombre = cabeceras.get("x-ms-client-principal-name")?.trim();
  if (nombre) return nombre;
  try {
    const datos = JSON.parse(Buffer.from(cabeceras.get("x-ms-client-principal") ?? "", "base64").toString("utf8"));
    const usuario: unknown = datos.claims.find((dato: { typ?: unknown }) => dato.typ === "urn:github:login")?.val;
    return typeof usuario === "string" ? usuario : "";
  } catch {
    return "";
  }
}

/** En desarrollo, los datos reales están en el propio ordenador y no hay inicio de sesión. */
export function puedeVerReales(acceso: Acceso, entorno: string | undefined): boolean {
  return acceso.tipo === "propietario" || entorno === "development";
}
