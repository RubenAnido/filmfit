import type { Ajuste } from "@/planes/ajustes";
import { BOTON, fechaLarga } from "./estilos";

interface Props {
  ajustes: Ajuste[];
  deshacer: (paseId: string) => void;
  deshacerTodos: () => void;
}

export function TusAjustes({ ajustes, deshacer, deshacerTodos }: Props) {
  if (ajustes.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold">Tus ajustes</h2>
      <ul className="mt-2 space-y-1 text-sm">
        {ajustes.map(({ tipo, pase }) => {
          const accion = tipo === "fijado" ? "Soltar" : "Recuperar";
          return (
            <li key={pase.id}>
              <strong className="font-semibold">{tipo === "fijado" ? "Fijado" : "Quitado"}:</strong> {pase.titulo},{" "}
              {fechaLarga(pase.fecha)}, {pase.hora}, {pase.cine}{" "}
              <button
                type="button"
                className="ml-2 underline underline-offset-2"
                aria-label={`${accion} ${pase.titulo}, ${pase.hora}`}
                onClick={() => deshacer(pase.id)}
              >
                {accion}
              </button>
            </li>
          );
        })}
      </ul>
      {ajustes.length > 1 && (
        <button type="button" className={`${BOTON} mt-2`} onClick={deshacerTodos}>
          Deshacer todos los ajustes
        </button>
      )}
    </section>
  );
}
