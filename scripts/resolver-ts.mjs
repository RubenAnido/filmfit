// Node ejecuta TypeScript sin compilarlo, pero no conoce el atajo "@/" ni completa la
// extensión de los ficheros. Esto lo añade para los scripts que usan código de src/.
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SRC = new URL("../src/", import.meta.url);

registerHooks({
  resolve(modulo, contexto, siguiente) {
    const propio = modulo.startsWith("@/") || (modulo.startsWith(".") && contexto.parentURL?.startsWith(SRC.href));
    if (propio) {
      const base = modulo.startsWith("@/") ? new URL(modulo.slice(2), SRC) : new URL(modulo, contexto.parentURL);
      const conExtension = `${base.href}.ts`;
      if (existsSync(fileURLToPath(conExtension))) {
        return { ...siguiente(conExtension, contexto), format: "module-typescript" };
      }
    }
    return siguiente(modulo, contexto);
  },
});
