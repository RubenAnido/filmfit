// Comprueba la aplicación ya arrancada: la página y un cálculo de planes exigente.
// Uso: node scripts/probar-imagen.mjs <url> <server-reference-manifest.json>
import { readFileSync } from "node:fs";

const [, , url, manifiesto] = process.argv;
const LIMITE_MS = 5000; // Requisito de rendimiento.

const inicio = performance.now();
let respuesta;
// Recién arrancada puede no responder, o responder con error, durante unos segundos.
while (!respuesta?.ok) {
  try {
    respuesta = await fetch(url);
  } catch (error) {
    if (performance.now() - inicio > 60_000) throw error;
  }
  if (performance.now() - inicio > 60_000) break;
  if (!respuesta?.ok) await new Promise((seguir) => setTimeout(seguir, 100));
}
const html = await respuesta.text();
console.log(`Primera página: ${Math.round(performance.now() - inicio)} ms desde que se empezó a pedir`);
exigir(respuesta.status === 200, `la página responde ${respuesta.status}`);
exigir(html.includes("Los datos son ficticios"), "la página no indica que los datos son ficticios");
exigir(/<meta name="robots" content="noindex/.test(html), "la página no pide a los buscadores que no la muestren");

const hoja = html.match(/\/_next\/static\/[^"]+\.css/)?.[0];
exigir(hoja && (await fetch(new URL(hoja, url))).ok, "no se sirven los estilos");

// Next.js identifica cada función del servidor con un código que cambia al compilar.
const acciones = Object.entries(JSON.parse(readFileSync(manifiesto, "utf8")).node);
const pedirPlanes = acciones.find(([, accion]) => accion.exportedName === "pedirPlanes")?.[0];
exigir(pedirPlanes, "no se encuentra pedirPlanes en el manifiesto");

const ids = [...new Set(html.match(/name="marca-[^"]+"/g))].map((nombre) => nombre.slice(12, -1));
const solicitud = {
  marcas: Object.fromEntries(ids.map((id, i) => [id, i < 4 ? "imprescindible" : "me-apetece"])),
  huecos: ["08", "09", "10"].map((dia) => ({ fecha: `2027-01-${dia}`, inicio: "12:00", fin: "01:00" })),
};
for (const vez of ["en frío", "de nuevo"]) {
  const antes = performance.now();
  const planes = await fetch(url, {
    method: "POST",
    headers: { "Next-Action": pedirPlanes, "Content-Type": "text/plain;charset=UTF-8" },
    body: JSON.stringify([solicitud]),
  });
  const texto = await planes.text();
  const ms = Math.round(performance.now() - antes);
  console.log(`Planes con ${ids.length} películas y tres días, ${vez}: ${ms} ms`);
  exigir(planes.ok && texto.includes('"ok":true'), `no se obtienen planes: ${planes.status} ${texto.slice(0, 300)}`);
  exigir(ms < LIMITE_MS, `los planes tardan más de ${LIMITE_MS} ms`);
}

function exigir(condicion, mensaje) {
  if (condicion) return;
  console.error(`ERROR: ${mensaje}`);
  process.exit(1);
}
