// Averigua en TMDB el idioma original de las películas de tu cartelera (data/real).
//   npm run tmdb                      consulta las que falten
//   npm run tmdb -- <id> <número>     corrige una con su número de TMDB
//   npm run tmdb -- <id> <idioma>     corrige una con el código de su idioma (es, en, ko…)
import "./resolver-ts.mjs";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const { cargarCartelera } = await import("@/data/cartelera");
const { escribirIdiomas, leerIdiomas } = await import("@/data/idiomas");
const { actualizarIdiomas, corregir } = await import("@/tmdb/actualizar");
const { crearCliente, ErrorDeTmdb } = await import("@/tmdb/cliente");

const raiz = new URL("../", import.meta.url);
const FICHERO = fileURLToPath(new URL("data/real/idiomas.json", raiz));
const CLAVES = fileURLToPath(new URL(".env.local", raiz));

try {
  await ejecutar(process.argv.slice(2));
} catch (error) {
  if (!(error instanceof ErrorDeTmdb)) throw error;
  terminar(error.message);
}

async function ejecutar(argumentos) {
  const { cartelera, datosReales } = cargarCartelera(fileURLToPath(new URL("data", raiz)), true);
  if (!datosReales) terminar("No hay ninguna cartelera en data/real. Copia antes el CSV.");

  const guardados = existsSync(FICHERO) ? leerIdiomas(readFileSync(FICHERO, "utf8")) : {};
  if (!guardados) terminar(`${FICHERO} está dañado. Arréglalo o cámbiale el nombre para empezar de cero.`);
  const hoy = new Date().toLocaleDateString("sv-SE"); // AAAA-MM-DD en hora local

  if (argumentos.length === 0) {
    const { idiomas, nuevas, dudosas } = await actualizarIdiomas(cartelera.peliculas, guardados, cliente(), hoy);
    guardar(idiomas);
    for (const { pelicula, ficha } of nuevas) console.log(`✓ ${pelicula.titulo}: ${nombreDe(ficha.idioma)}`);
    for (const { pelicula, candidatas } of dudosas) {
      console.log(`\n? ${pelicula.titulo} (${pelicula.director || "sin director"}), ${pelicula.id}`);
      for (const c of candidatas) {
        const director = c.directores.join(", ") || "sin director";
        console.log(`    ${c.id}  ${c.titulo} (${c.estreno.slice(0, 4) || "sin año"}), ${director}, ${nombreDe(c.idioma)}`);
      }
      if (candidatas.length === 0) console.log("    TMDB no encuentra nada parecido.");
    }
    console.log(`\n${nuevas.length} consultadas con éxito, ${dudosas.length} dudosas, ${cartelera.peliculas.length} en cartelera.`);
    if (dudosas.length > 0) {
      console.log("Para corregir una dudosa, con su número de TMDB o con su idioma (es, en…):");
      console.log(`  npm run tmdb -- ${dudosas[0].pelicula.id} <número o idioma>`);
    }
    return;
  }

  const [id, valor] = argumentos;
  if (argumentos.length !== 2) terminar("Uso: npm run tmdb -- <id de la película> <número de TMDB o idioma>");
  const pelicula = cartelera.peliculas.find((otra) => otra.id === id);
  if (!pelicula) terminar(`No hay ninguna película ${id} en la cartelera.`);
  const resultado = await corregir(pelicula, valor, guardados, cliente, hoy);
  if ("error" in resultado) terminar(resultado.error);
  guardar(resultado.idiomas);
  const segun = resultado.ficha ? ` («${resultado.ficha.titulo}» en TMDB)` : "";
  console.log(`✓ ${pelicula.titulo}: ${nombreDe(resultado.idiomas[id].idioma)}${segun}`);
}

function cliente() {
  if (existsSync(CLAVES)) process.loadEnvFile(CLAVES);
  const clave = process.env.TMDB_CLAVE?.trim();
  if (!clave) terminar("Falta la clave. Crea el fichero .env.local con la línea TMDB_CLAVE=tu-clave");
  return crearCliente(clave);
}

/** Escribe primero en otro fichero: si se interrumpe, no se pierde lo que había. */
function guardar(idiomas) {
  writeFileSync(`${FICHERO}.nuevo`, escribirIdiomas(idiomas));
  renameSync(`${FICHERO}.nuevo`, FICHERO);
}

function nombreDe(idioma) {
  return idioma ? new Intl.DisplayNames("es", { type: "language" }).of(idioma) : "idioma desconocido";
}

function terminar(mensaje) {
  console.error(mensaje);
  process.exit(1);
}
