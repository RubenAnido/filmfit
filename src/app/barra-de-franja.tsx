import { useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Minutos } from "@/engine/tipos";
import {
  empujarFranja,
  esDeMadrugada,
  HORAS_ELEGIBLES,
  horaMinima,
  limitesDelExtremo,
  moverExtremo,
  moverFranja,
  PASO,
  textoHora,
  type Franja,
} from "@/planes/franjas";
import { situar } from "@/planes/linea-de-tiempo";

/** Lo que se puede arrastrar: un extremo o la franja entera. */
type Parte = "desde" | "hasta" | "entera";

interface Props {
  /** Para distinguirla de las demás con un lector de pantalla. */
  nombre: string;
  franja: Franja;
  /** Las demás franjas del mismo día. */
  otras: Franja[];
  ahora: Minutos;
  desactivada: boolean;
  cambiar: (nueva: Franja) => void;
}

const FOCO = "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600";
const RAYADO =
  "absolute inset-y-0 rounded-lg border border-current/25 bg-[repeating-linear-gradient(135deg,color-mix(in_srgb,currentColor_25%,transparent)_0_2px,transparent_2px_7px)]";

/** Barra con las horas del día en la que se arrastra una franja. Lo rayado no se puede elegir. */
export function BarraDeFranja({ nombre, franja, otras, ahora, desactivada, cambiar }: Props) {
  // Se calcula siempre desde la posición inicial: al volver atrás sin soltar, recupera su duración.
  const [arrastre, setArrastre] = useState<{ parte: Parte; x: number; minutosPorPixel: number; inicial: Franja } | null>(null);
  const minima = horaMinima(franja.fecha, ahora);

  function aplicar(nueva: Franja) {
    if (nueva.desde !== franja.desde || nueva.hasta !== franja.hasta) cambiar({ ...franja, desde: nueva.desde, hasta: nueva.hasta });
  }

  function empezar(evento: PointerEvent, parte: Parte) {
    if (evento.button !== 0 || !evento.isPrimary) return;
    evento.currentTarget.setPointerCapture(evento.pointerId);
    const { width } = evento.currentTarget.closest("[data-barra]")!.getBoundingClientRect();
    const minutosPorPixel = (HORAS_ELEGIBLES.hasta - HORAS_ELEGIBLES.desde) / width;
    setArrastre({ parte, x: evento.clientX, minutosPorPixel, inicial: franja });
  }

  function mover(evento: PointerEvent) {
    if (!arrastre) return;
    const { parte, x, minutosPorPixel, inicial } = arrastre;
    const movido = (evento.clientX - x) * minutosPorPixel;
    aplicar(
      parte === "entera"
        ? moverFranja(inicial, inicial.desde + movido, otras, ahora)
        : moverExtremo(inicial, parte, inicial[parte] + movido, otras, ahora),
    );
  }

  function conTeclado(evento: KeyboardEvent, parte: Parte) {
    const paso = {
      ArrowLeft: -PASO, ArrowDown: -PASO, ArrowRight: PASO, ArrowUp: PASO, PageDown: -60, PageUp: 60,
    }[evento.key];
    if (paso === undefined) return;
    evento.preventDefault();
    aplicar(
      parte === "entera"
        ? empujarFranja(franja, paso, otras, ahora)
        : moverExtremo(franja, parte, franja[parte] + paso, otras, ahora),
    );
  }

  /** Cada parte se comporta como un control deslizante. */
  const control = (parte: Parte) => {
    const extremo = parte === "hasta" ? "hasta" : "desde";
    const [min, max] =
      parte === "entera"
        ? [minima, HORAS_ELEGIBLES.hasta - (franja.hasta - franja.desde)]
        : limitesDelExtremo(franja, parte, otras, ahora);
    const hora = `${textoHora(franja[extremo])}${esDeMadrugada(franja[extremo]) ? " del día siguiente" : ""}`;
    return {
      role: "slider",
      tabIndex: desactivada ? -1 : 0,
      "aria-label": `${{ desde: "Desde", hasta: "Hasta", entera: "Mover entera" }[parte]}, ${nombre}`,
      "aria-valuemin": min,
      "aria-valuemax": max,
      "aria-valuenow": franja[extremo],
      "aria-valuetext": parte === "entera" ? `de ${hora} a ${textoHora(franja.hasta)}` : hora,
      "aria-disabled": desactivada,
      onPointerDown: (evento: PointerEvent) => empezar(evento, parte),
      onPointerMove: mover,
      onPointerUp: () => setArrastre(null),
      onPointerCancel: () => setArrastre(null),
      onKeyDown: (evento: KeyboardEvent) => conTeclado(evento, parte),
    };
  };

  return (
    // Con el dedo, en vertical se sigue desplazando la página.
    <div
      data-barra
      className={`relative h-8 touch-pan-y rounded-lg bg-current/8 select-none ${desactivada ? "pointer-events-none opacity-50" : ""}`}
    >
      {minima > HORAS_ELEGIBLES.desde && (
        <div className={RAYADO} title="Ya ha pasado" style={situar({ desde: HORAS_ELEGIBLES.desde, hasta: minima }, HORAS_ELEGIBLES)} />
      )}
      {otras.map((otra) => (
        <div key={otra.desde} className={RAYADO} title="Ocupado por otra franja" style={situar(otra, HORAS_ELEGIBLES)} />
      ))}
      <div className="absolute inset-y-0" style={situar(franja, HORAS_ELEGIBLES)}>
        <div
          {...control("entera")}
          className={`absolute inset-0 rounded-lg bg-sky-700 ${FOCO} ${arrastre?.parte === "entera" ? "cursor-grabbing" : "cursor-grab"}`}
        />
        {(["desde", "hasta"] as const).map((extremo) => (
          <div
            key={extremo}
            {...control(extremo)}
            // El área que responde sobresale un poco: en una franja de una hora apenas cabrían los dos extremos.
            className={`absolute inset-y-0 flex w-[min(1.125rem,33%)] cursor-ew-resize items-center justify-center rounded-lg ${FOCO} after:absolute after:inset-y-0 ${
              extremo === "desde" ? "left-0 after:right-0 after:-left-2" : "right-0 after:-right-2 after:left-0"
            }`}
          >
            <span className="h-3.5 w-1 border-x-[1.5px] border-white" />
          </div>
        ))}
      </div>
    </div>
  );
}
