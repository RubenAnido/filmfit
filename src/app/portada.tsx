/** Todos dejan leer bien el texto blanco. */
const COLORES = [
  "bg-sky-900",
  "bg-rose-900",
  "bg-emerald-900",
  "bg-violet-900",
  "bg-amber-900",
  "bg-teal-900",
  "bg-fuchsia-900",
  "bg-slate-700",
];

/** Portada de color con quien dirige, para las películas sin cartel. Siempre es del mismo color. */
export function Portada({ id, director }: { id: string; director: string }) {
  const suma = [...id].reduce((total, letra) => total + letra.charCodeAt(0), 0);
  return (
    <span className={`block h-full p-3 text-left text-white ${COLORES[suma % COLORES.length]}`}>
      <span className="line-clamp-3 text-sm opacity-80">{director}</span>
    </span>
  );
}
