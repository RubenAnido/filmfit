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
let html = await respuesta.text();
console.log(`Primera página: ${Math.round(performance.now() - inicio)} ms desde que se empezó a pedir`);
exigir(respuesta.status === 200, `la página responde ${respuesta.status}`);
// En Azure, el propietario puede haber elegido que los visitantes vean los horarios reales.
const enAzure = Boolean(process.env.ENTRADA_CLIENT_ID);
// Recién arrancada, el almacén tarda y el visitante ve la demo: se da tiempo a que se recupere.
for (let i = 0; enAzure && i < 3 && html.includes("Los datos son ficticios"); i++) {
  await new Promise((seguir) => setTimeout(seguir, 2000));
  html = await (await fetch(url)).text();
}
const esDemo = html.includes("Los datos son ficticios");
exigir(esDemo || (enAzure && html.includes("Horarios de Cinesa")), "la página no indica de dónde salen los datos");
console.log(esDemo ? "Los visitantes ven la demo" : "Los visitantes ven los horarios reales, porque el propietario los comparte");
exigir(/<meta name="robots" content="noindex/.test(html), "la página no pide a los buscadores que no la muestren");

const hoja = html.match(/\/_next\/static\/[^"]+\.css/)?.[0];
exigir(hoja && (await fetch(new URL(hoja, url))).ok, "no se sirven los estilos");

// Next.js identifica cada función del servidor con un código que cambia al compilar.
const acciones = Object.entries(JSON.parse(readFileSync(manifiesto, "utf8")).node);
const codigoDe = (nombre) => {
  const codigo = acciones.find(([, accion]) => accion.exportedName === nombre)?.[0];
  exigir(codigo, `no se encuentra ${nombre} en el manifiesto`);
  return codigo;
};
const pedirPlanes = codigoDe("pedirPlanes");

const ids = [...new Set([...html.matchAll(/data-pelicula="([^"]+)"/g)].map(([, id]) => id))].slice(0, 15);
// La demo se mueve sola al próximo fin de semana: sus días se leen de la página.
const dias = [...new Set([...html.matchAll(/<option value="(\d{4}-\d{2}-\d{2})"/g)].map(([, dia]) => dia))];
exigir(dias.length >= (esDemo ? 3 : 1), "no hay días por delante");
const solicitud = {
  marcas: Object.fromEntries(ids.map((id, i) => [id, i < 4 ? "imprescindible" : "me-apetece"])),
  // El máximo de días: es lo que más tarda.
  huecos: dias.slice(0, 7).map((fecha) => ({ fecha, inicio: "11:00", fin: "01:00" })),
};
const pedir = (origen, cabeceras) =>
  fetch(url, {
    method: "POST",
    headers: { "Next-Action": pedirPlanes, "Content-Type": "text/plain;charset=UTF-8", ...cabeceras },
    body: JSON.stringify([origen, solicitud]),
  });

for (const vez of ["en frío", "de nuevo"]) {
  const antes = performance.now();
  const planes = await pedir(esDemo ? "demo" : "publico");
  const texto = await planes.text();
  const ms = Math.round(performance.now() - antes);
  console.log(`Planes con ${ids.length} películas y ${solicitud.huecos.length} días, ${vez}: ${ms} ms`);
  exigir(planes.ok && texto.includes('"ok":true'), `no se obtienen planes: ${planes.status} ${texto.slice(0, 300)}`);
  // El requisito es con la aplicación activa: el primer cálculo tras arrancar solo se informa.
  exigir(vez === "en frío" || ms < LIMITE_MS, `los planes tardan más de ${LIMITE_MS} ms`);
}

// Solo en Azure: comprueba que «Entrar» lleva a GitHub. La autenticación puede tardar en activarse.
if (enAzure) {
  exigir(html.includes("/.auth/login/github"), "la página no ofrece entrar");
  const limite = performance.now() + 60_000;
  let destino = "";
  while (!destino && performance.now() < limite) {
    const entrar = await fetch(new URL("/.auth/login/github", url), { redirect: "manual" });
    destino = entrar.headers.get("location") ?? "";
    if (!destino) await new Promise((seguir) => setTimeout(seguir, 2000));
  }
  exigir(
    destino.startsWith("https://github.com/") && destino.includes(process.env.ENTRADA_CLIENT_ID),
    "«Entrar» no lleva a GitHub",
  );
  console.log("«Entrar» lleva a GitHub");
}

// Los datos reales no se dan a un visitante, ni aunque escriba él mismo las cabeceras de Azure.
const falsas = {
  "X-MS-CLIENT-PRINCIPAL-ID": process.env.PROPIETARIO || "1",
  "X-MS-CLIENT-PRINCIPAL-IDP": "github",
  "X-MS-CLIENT-PRINCIPAL-NAME": "intruso",
};
for (const cabeceras of [{}, falsas]) {
  const texto = await (await pedir("real", cabeceras)).text();
  exigir(texto.includes('"sesionCaducada":true'), `se atienden los datos reales sin permiso: ${texto.slice(0, 300)}`);
}
if (esDemo) {
  const texto = await (await pedir("publico", falsas)).text();
  exigir(texto.includes("ya no están disponibles"), `se dan horarios que no se comparten: ${texto.slice(0, 300)}`);
}
// Ni decidir si se comparten.
for (const cabeceras of [{}, falsas]) {
  const opciones = {
    method: "POST",
    headers: { "Next-Action": codigoDe("compartirHorarios"), "Content-Type": "text/plain;charset=UTF-8", ...cabeceras },
    body: JSON.stringify([!esDemo]), // Lo que ya hay: aunque se admitiera, no cambiaría nada.
  };
  const texto = await (await fetch(new URL("/cargar", url), opciones)).text();
  exigir(texto.includes("Tu sesión ha caducado"), `se puede compartir sin permiso: ${texto.slice(0, 300)}`);
}
// Tampoco pueden cargar horarios. El fichero va vacío: aunque se admitiera, no cambiaría nada.
for (const cabeceras of [{}, falsas]) {
  const cuerpo = new FormData(); // Formato con el que React envía un formulario.
  cuerpo.set("1_horarios", new File([""], "horarios.csv"));
  cuerpo.set("0", '["$K1"]');
  const opciones = { method: "POST", headers: { "Next-Action": codigoDe("cargarHorarios"), ...cabeceras }, body: cuerpo };
  const texto = await (await fetch(new URL("/cargar", url), opciones)).text();
  exigir(texto.includes('"sesionCaducada":true'), `se puede cargar sin permiso: ${texto.slice(0, 300)}`);
}
// Ni gastar la clave de TMDB o cambiar las fichas.
for (const [nombre, datos] of [["buscarFichas", [[]]], ["pedirCandidatas", ["x"]], ["elegirFicha", ["x", 1]]]) {
  for (const cabeceras of [{}, falsas]) {
    const opciones = {
      method: "POST",
      headers: { "Next-Action": codigoDe(nombre), "Content-Type": "text/plain;charset=UTF-8", ...cabeceras },
      body: JSON.stringify(datos),
    };
    const texto = await (await fetch(new URL("/cargar", url), opciones)).text();
    exigir(texto.includes('"sesionCaducada":true'), `se puede usar TMDB sin permiso: ${texto.slice(0, 300)}`);
  }
}
const suplantada = await (await fetch(url, { headers: falsas })).text();
exigir(!suplantada.includes("intruso") && !suplantada.includes("Cartelera real"), "la página acepta una identidad falsificada");
console.log("Sin permiso no se ven, cargan ni comparten los datos del propietario");

function exigir(condicion, mensaje) {
  if (condicion) return;
  console.error(`ERROR: ${mensaje}`);
  process.exit(1);
}
