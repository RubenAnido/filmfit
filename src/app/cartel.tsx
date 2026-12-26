import { useState } from "react";

const DIRECCION = "https://image.tmdb.org/t/p";

interface Props {
  /** Parte final de la dirección, como "/abc.jpg". */
  cartel: string;
  pequeno?: boolean;
  /** Se pide enseguida, sin esperar a saber si se ve. */
  urgente?: boolean;
}

/**
 * Cartel de TMDB, que cubre el elemento que lo contiene. El navegador elige el tamaño y lo pide
 * directamente a TMDB: pasar por nuestra aplicación, como haría next/image, la cargaría sin ganar nada.
 */
export function Cartel({ cartel, pequeno = false, urgente = false }: Props) {
  const [falla, setFalla] = useState(false);
  // Sin él se ve lo que hay detrás, en lugar del icono de imagen rota.
  if (falla) return null;

  const tamano = (ancho: number) => `${DIRECCION}/w${ancho}${cartel}`;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      // El título está siempre escrito encima o al lado: repetirlo molestaría en un lector de pantalla.
      alt=""
      src={tamano(pequeno ? 92 : 342)}
      srcSet={pequeno ? undefined : [185, 342, 500].map((ancho) => `${tamano(ancho)} ${ancho}w`).join(", ")}
      // Ancho aproximado de una tarjeta en cada pantalla; ver la cuadrícula de lista-de-peliculas.tsx.
      sizes={pequeno ? undefined : "(min-width: 1024px) 15rem, (min-width: 768px) 24vw, (min-width: 640px) 32vw, 48vw"}
      loading={urgente ? "eager" : "lazy"}
      fetchPriority={urgente ? "high" : "auto"}
      decoding="async"
      onError={() => setFalla(true)}
      // La página llega hecha del servidor: pudo fallar antes de que React atendiera el aviso.
      ref={(imagen) => {
        if (imagen?.complete && imagen.currentSrc && imagen.naturalWidth === 0) setFalla(true);
      }}
      referrerPolicy="no-referrer"
      className="absolute inset-0 h-full w-full object-cover"
    />
  );
}
