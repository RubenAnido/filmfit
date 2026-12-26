"use client";

import { useRef, useState } from "react";
import type { FichaVista } from "@/tmdb/fichas";
import { buscarFichas, type Candidatas, type FalloDeTmdb } from "./acciones-tmdb";
import { Fichas } from "./fichas";
import { Formulario } from "./formulario";
import { PELICULAS_POR_TANDA } from "./tandas";

interface Props {
  /** Fichas de lo ya cargado; vacías si no hay horarios. */
  iniciales: FichaVista[];
  /** Si hay clave de TMDB. */
  conTmdb: boolean;
}

/** El formulario de carga y, debajo, las fichas de TMDB, que se buscan solas después de cargar. */
export function Carga({ iniciales, conTmdb }: Props) {
  const [fichas, setFichas] = useState(iniciales);
  const [candidatas, setCandidatas] = useState<Candidatas>({});
  const [avance, setAvance] = useState<{ hechas: number; total: number } | null>(null);
  const [fallo, setFallo] = useState<FalloDeTmdb | null>(null);
  const buscando = useRef(false);

  async function buscar(lista: FichaVista[]) {
    const ids = lista.filter(({ pendiente }) => pendiente).map(({ id }) => id);
    if (!conTmdb || buscando.current || ids.length === 0) return;
    buscando.current = true;
    setFallo(null);
    try {
      for (let hechas = 0; hechas < ids.length; hechas += PELICULAS_POR_TANDA) {
        setAvance({ hechas, total: ids.length });
        const resultado = await buscarFichas(ids.slice(hechas, hechas + PELICULAS_POR_TANDA));
        if (!resultado.ok) {
          setFallo(resultado);
          break;
        }
        setFichas(resultado.fichas);
        setCandidatas((anteriores) => ({ ...anteriores, ...resultado.candidatas }));
      }
    } catch {
      setFallo({ ok: false, mensaje: "La búsqueda se ha cortado. Lo encontrado hasta ahora está guardado." });
    } finally {
      buscando.current = false;
      setAvance(null);
    }
  }

  return (
    <>
      <Formulario
        ocupado={avance !== null}
        alCargar={(nuevas) => {
          setFichas(nuevas);
          setCandidatas({});
          void buscar(nuevas);
        }}
      />
      {conTmdb && fichas.length > 0 && (
        <Fichas
          fichas={fichas}
          cambiarFichas={setFichas}
          candidatas={candidatas}
          avance={avance}
          fallo={fallo}
          buscar={() => void buscar(fichas)}
        />
      )}
    </>
  );
}
