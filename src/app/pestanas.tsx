import { useRef, type KeyboardEvent, type ReactNode } from "react";

interface Pestana<T extends string> {
  id: T;
  titulo: string;
  contenido: ReactNode;
}

interface Props<T extends string> {
  /** Para los lectores de pantalla. */
  nombre: string;
  pestanas: Pestana<T>[];
  activa: T;
  cambiar: (id: T) => void;
  /** Botón que acompaña a las pestañas, siempre a la vista. */
  accion?: ReactNode;
}

/**
 * Solo una pestaña admite el tabulador; entre ellas se pasa con las flechas, que es lo habitual.
 * Las ocultas no se desmontan: conservan, por ejemplo, los pases desplegados.
 */
export function Pestanas<T extends string>({ nombre, pestanas, activa, cambiar, accion }: Props<T>) {
  const lista = useRef<HTMLDivElement>(null);

  function conTeclado(evento: KeyboardEvent) {
    const actual = pestanas.findIndex(({ id }) => id === activa);
    const destino = { ArrowRight: actual + 1, ArrowLeft: actual - 1, Home: 0, End: pestanas.length - 1 }[evento.key];
    if (destino === undefined) return;
    evento.preventDefault();
    const i = (destino + pestanas.length) % pestanas.length;
    cambiar(pestanas[i]!.id);
    lista.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[i]?.focus();
  }

  return (
    <>
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-current/20 bg-background">
        <div ref={lista} role="tablist" aria-label={nombre} onKeyDown={conTeclado} className="flex gap-6 self-end">
          {pestanas.map(({ id, titulo }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`pestana-${id}`}
              aria-controls={`panel-${id}`}
              aria-selected={id === activa}
              tabIndex={id === activa ? 0 : -1}
              className={`-mb-px border-b-2 py-3 text-lg ${
                id === activa ? "border-sky-700 font-semibold" : "border-transparent opacity-70 hover:opacity-100"
              }`}
              onClick={() => cambiar(id)}
            >
              {titulo}
            </button>
          ))}
        </div>
        {accion}
      </div>
      {pestanas.map(({ id, contenido }) => (
        <div
          key={id}
          role="tabpanel"
          id={`panel-${id}`}
          aria-labelledby={`pestana-${id}`}
          hidden={id !== activa}
          className="pt-4"
        >
          {contenido}
        </div>
      ))}
    </>
  );
}
