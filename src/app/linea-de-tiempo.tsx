import { esperas, horasDelEje, situar } from "@/planes/linea-de-tiempo";
import type { DiaVista, Tramo } from "@/planes/tipos";
import { etiquetaDeVersion } from "@/planes/versiones";

/**
 * Ancho mínimo por hora. En escritorio, junto al menú, cabe un día de 11:00 a 01:00; en pantallas estrechas
 * se desplaza en horizontal en vez de encogerse.
 */
const REM_POR_HORA = 3.25;

export function LineaDeTiempo({ dia, eje }: { dia: DiaVista; eje: Tramo }) {
  const horas = horasDelEje(eje);

  return (
    <div className="mt-1 overflow-x-auto px-3" tabIndex={0} role="group" aria-label="Línea de tiempo del día">
      <div style={{ minWidth: `${(horas.length - 1) * REM_POR_HORA}rem` }}>
        <div className="relative h-5 text-xs tabular-nums opacity-70" aria-hidden>
          {horas.map(({ minuto, texto }) => (
            <span
              key={minuto}
              className="absolute -translate-x-1/2"
              style={{ left: situar({ desde: minuto, hasta: minuto }, eje).left }}
            >
              {texto}
            </span>
          ))}
        </div>

        <div className="relative h-28">
          {dia.huecos.map((hueco) => (
            <div key={hueco.desde} className="absolute inset-y-0 rounded bg-current/10" style={situar(hueco, eje)} />
          ))}
          {horas.map(({ minuto }) => (
            <div
              key={minuto}
              className="absolute inset-y-0 border-l border-current/15"
              style={{ left: situar({ desde: minuto, hasta: minuto }, eje).left }}
            />
          ))}
          <ol>
            {dia.pases.map((pase) => (
              <li
                key={pase.id}
                className="absolute inset-y-1 overflow-hidden rounded bg-sky-800 px-1.5 py-1 text-xs leading-snug text-white"
                style={situar(pase.tramo, eje)}
                title={[pase.titulo, `${pase.inicio}–${pase.fin}`, pase.cine, etiquetaDeVersion(pase.version)].filter(Boolean).join(", ")}
              >
                <span className="line-clamp-2 text-sm leading-tight font-medium">{pase.titulo}</span>
                <span className="block truncate tabular-nums">
                  {pase.inicio}–{pase.fin}
                </span>
                <span className="block truncate">{pase.cine}</span>
                <span className="block truncate">{etiquetaDeVersion(pase.version)}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="relative h-5 text-xs opacity-80">
          {esperas(dia.pases).map(({ tramo, texto }) => (
            <span
              key={tramo.desde}
              className="absolute top-0.5 -translate-x-1/2 whitespace-nowrap"
              style={{ left: situar({ desde: (tramo.desde + tramo.hasta) / 2, hasta: tramo.hasta }, eje).left }}
            >
              <span className="sr-only">Espera: </span>
              {texto}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
