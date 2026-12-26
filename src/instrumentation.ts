/**
 * Next.js la llama una vez, al arrancar. Azure apaga la aplicación cuando nadie la usa, así que casi
 * siempre arranca con alguien esperando: se empiezan a leer ya los horarios, mientras se prepara la
 * página. Al llegar su petición, espera a esta lectura en lugar de empezar otra.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { obtenerAlmacen } = await import("@/almacen/almacen");
  // Sin esperar a que acabe, para no retrasar el arranque. Si falla, lo intentará la petición y dirá por qué.
  try {
    obtenerAlmacen()?.leer().catch(() => {});
  } catch {}
}
