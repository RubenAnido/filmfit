import { useEffect, useRef, useState, type PointerEvent } from "react";
import { CINES } from "@/data/cines";
import { moverCine } from "@/planes/preferencias";

const NOMBRES = new Map(CINES.map(({ id, nombre }) => [id, nombre]));

interface Props {
  /** Todos los cines, de más a menos favorito. */
  cines: string[];
  /** Los que se muestran; los demás conservan su puesto. */
  disponibles: string[];
  cambiar: (nuevos: string[]) => void;
}

interface Arrastre {
  id: string;
  desde: number;
  /** Puesto en el que quedaría al soltar. */
  hasta: number;
  /** Píxeles que se ha movido la fila. */
  movido: number;
  /** Altura del puntero al empezar. */
  origen: number;
  /** Distancia entre una fila y la siguiente. */
  paso: number;
}

/**
 * Lista que se ordena arrastrando o con flechas, que sirven a quien usa el teclado o un lector de
 * pantalla. No usa el arrastre propio del navegador porque no funciona bien con el dedo.
 */
export function OrdenDeCines({ cines, disponibles, cambiar }: Props) {
  const visibles = cines.filter((id) => disponibles.includes(id));
  const lista = useRef<HTMLOListElement>(null);
  const movido = useRef<{ id: string; paso: -1 | 1 } | null>(null);
  const [arrastre, setArrastre] = useState<Arrastre | null>(null);
  const arrastrando = arrastre !== null;

  // El foco acompaña al cine movido, para poder seguir moviéndolo con el teclado.
  useEffect(() => {
    if (!movido.current) return;
    const { id, paso } = movido.current;
    movido.current = null;
    const boton = (p: number) => lista.current?.querySelector<HTMLButtonElement>(`[data-mover="${id}:${p}"]`);
    const mismo = boton(paso);
    (mismo?.disabled ? boton(-paso) : mismo)?.focus();
  }, [cines]);

  useEffect(() => {
    if (!arrastrando) return;
    const cancelar = (evento: KeyboardEvent) => evento.key === "Escape" && setArrastre(null);
    window.addEventListener("keydown", cancelar);
    return () => window.removeEventListener("keydown", cancelar);
  }, [arrastrando]);

  function empezar(evento: PointerEvent, id: string, desde: number) {
    const [primera, segunda] = lista.current?.children ?? [];
    if (evento.button !== 0 || !evento.isPrimary || !primera || !segunda) return;
    evento.preventDefault();
    // Los siguientes avisos llegan aquí aunque el puntero salga del asa.
    evento.currentTarget.setPointerCapture(evento.pointerId);
    const paso = segunda.getBoundingClientRect().top - primera.getBoundingClientRect().top;
    setArrastre({ id, desde, hasta: desde, movido: 0, origen: evento.pageY, paso });
  }

  function mover(evento: PointerEvent) {
    if (!arrastre) return;
    const { desde, origen, paso } = arrastre;
    // No sale de la lista.
    const movido = Math.min(Math.max(evento.pageY - origen, -desde * paso), (visibles.length - 1 - desde) * paso);
    setArrastre({ ...arrastre, movido, hasta: desde + Math.round(movido / paso) });
  }

  function soltar() {
    if (!arrastre) return;
    setArrastre(null);
    const { id, desde, hasta } = arrastre;
    if (hasta !== desde) cambiar(moverCine(cines, id, hasta - desde, disponibles));
  }

  /** Cuánto se aparta una fila para enseñar dónde quedará la que se arrastra. */
  function desplazamiento(i: number): number {
    if (!arrastre) return 0;
    const { desde, hasta, movido, paso } = arrastre;
    if (i === desde) return movido;
    if (i > desde && i <= hasta) return -paso;
    if (i < desde && i >= hasta) return paso;
    return 0;
  }

  return (
    <ol ref={lista} aria-labelledby="orden-de-cines" className="mt-2 space-y-1.5">
      {visibles.map((id, i) => {
        const elegida = arrastre?.id === id;
        // Mientras se arrastra, cada fila enseña ya el puesto que tendría.
        const puesto = 1 + (elegida ? arrastre.hasta : i + Math.sign(desplazamiento(i)));
        return (
          <li
            key={id}
            data-cine={id}
            style={arrastre ? { transform: `translateY(${desplazamiento(i)}px)` } : undefined}
            className={`relative flex items-center rounded-lg border bg-background ${
              elegida ? "z-10 border-sky-700 shadow-lg" : "border-current/30"
            } ${arrastrando && !elegida ? "transition-transform duration-150" : ""}`}
          >
            <span
              aria-hidden
              title="Arrastra para ordenar"
              // Sin touch-none, el dedo desplazaría la página.
              className={`touch-none px-3 py-2 select-none ${elegida ? "cursor-grabbing" : "cursor-grab"}`}
              onPointerDown={(evento) => empezar(evento, id, i)}
              onPointerMove={mover}
              onPointerUp={soltar}
              onPointerCancel={() => setArrastre(null)}
            >
              <svg viewBox="0 0 10 16" className="h-4 w-2.5 fill-current opacity-50">
                {[2, 8, 14].flatMap((y) => [2, 8].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />))}
              </svg>
            </span>
            <span className="grow">
              <span className="tabular-nums opacity-70">{puesto}.</span> {NOMBRES.get(id)}
            </span>
            {([-1, 1] as const).map((paso) => (
              <button
                key={paso}
                type="button"
                data-mover={`${id}:${paso}`}
                className="rounded-md px-2.5 py-2 hover:bg-current/10 disabled:opacity-25"
                aria-label={`${paso === -1 ? "Subir" : "Bajar"} ${NOMBRES.get(id)}, puesto ${i + 1}`}
                disabled={paso === -1 ? i === 0 : i === visibles.length - 1}
                onClick={() => {
                  movido.current = { id, paso };
                  cambiar(moverCine(cines, id, paso, disponibles));
                }}
              >
                <svg viewBox="0 0 20 20" aria-hidden className="size-4 fill-none stroke-current stroke-2">
                  <path d={paso === -1 ? "M10 16V4m-5 5 5-5 5 5" : "M10 4v12m-5-5 5 5 5-5"} />
                </svg>
              </button>
            ))}
          </li>
        );
      })}
    </ol>
  );
}
