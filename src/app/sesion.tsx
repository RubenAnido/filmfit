import Link from "next/link";
import type { Acceso } from "@/acceso/acceso";

const ENLACE = "underline underline-offset-2";

// Son direcciones de Azure, no páginas de la aplicación: no existen en local.
const ENTRAR = "/.auth/login/github?post_login_redirect_uri=";
const SALIR = "/.auth/logout?post_logout_redirect_uri=%2F";

interface Props {
  acceso: Acceso;
  puedeCargar?: boolean;
  /** Página a la que se vuelve tras entrar. */
  volverA?: string;
}

export function Sesion({ acceso, puedeCargar = false, volverA = "/" }: Props) {
  const cargar = puedeCargar && (
    <Link href="/cargar" className={ENLACE}>
      Cargar horarios
    </Link>
  );
  if (acceso.tipo === "desactivado") return cargar && <p className="text-sm">{cargar}</p>;
  if (acceso.tipo === "visitante") {
    return (
      <p className="text-sm">
        <a href={ENTRAR + encodeURIComponent(volverA)} className={ENLACE}>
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
      {cargar && <> · {cargar}</>}
    </p>
  );
}

export function VolverAEntrar({ volverA = "/" }: { volverA?: string }) {
  return (
    <a href={ENTRAR + encodeURIComponent(volverA)} className={ENLACE}>
      Volver a entrar
    </a>
  );
}
