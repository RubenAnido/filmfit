import Image from "next/image";
import logoTmdb from "./tmdb.svg";

/** Obligatorio en las páginas que muestran datos de TMDB. */
export function AvisoTmdb() {
  return (
    <footer className="mt-16 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-current/15 pt-4 text-sm">
      <Image src={logoTmdb} alt="TMDB" className="h-3 w-auto" />
      {/* El aviso va en inglés porque es el texto que exigen sus condiciones. */}
      <p className="opacity-70">
        Los títulos, los carteles, el país y el idioma original de las películas proceden de TMDB.{" "}
        <span lang="en">
          This product uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.
        </span>
      </p>
    </footer>
  );
}
