import type { Acceso } from "@/acceso/acceso";

const ENLACE = "underline underline-offset-2";

// Son direcciones de Azure, no páginas de la aplicación: no existen en local.
const ENTRAR = "/.auth/login/github?post_login_redirect_uri=%2F";
const SALIR = "/.auth/logout?post_logout_redirect_uri=%2F";

export function Sesion({ acceso }: { acceso: Acceso }) {
  if (acceso.tipo === "desactivado") return null;
  if (acceso.tipo === "visitante") {
    return (
      <p className="text-sm">
        <a href={ENTRAR} className={ENLACE}>
          Entrar
        </a>
      </p>
    );
  }
  return (
    <p className="text-sm">
      {acceso.tipo === "propietario"
        ? `Has entrado${acceso.nombre && ` como ${acceso.nombre}`}.`
        : `${acceso.nombre ? `La cuenta ${acceso.nombre}` : "Tu cuenta"} no tiene acceso a los horarios reales.`}{" "}
      <a href={SALIR} className={ENLACE}>
        Salir
      </a>
    </p>
  );
}

export function VolverAEntrar() {
  return (
    <a href={ENTRAR} className={ENLACE}>
      Volver a entrar
    </a>
  );
}
