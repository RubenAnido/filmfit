import { useEffect, useId, useRef, type ReactNode } from "react";
import { BOTON } from "./estilos";

interface Props {
  titulo: string;
  cerrar: () => void;
  children: ReactNode;
}

/**
 * Ventana sobre la página. Se abre al montarla. Es la nativa del navegador, que ya se cierra con
 * Escape, no deja salir el foco y lo devuelve al botón de origen.
 */
export function Ventana({ titulo, cerrar, children }: Props) {
  const ventana = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  useEffect(() => {
    if (!ventana.current?.open) ventana.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ventana}
      aria-labelledby={idTitulo}
      onClose={cerrar}
      // El fondo pertenece a la propia ventana; lo de dentro, al bloque que contiene.
      onClick={(evento) => evento.target === ventana.current && ventana.current.close()}
      className="m-auto w-[min(40rem,calc(100%-2rem))] rounded-lg bg-background text-foreground backdrop:bg-black/60"
    >
      <div className="max-h-[80vh] overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-4">
          <h2 id={idTitulo} className="text-xl font-semibold">
            {titulo}
          </h2>
          <button type="button" className={BOTON} onClick={() => ventana.current?.close()}>
            Cerrar
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
