// En Windows, si la terminal se abre en "c:\" (minúscula), Vitest se carga dos veces
// y falla. Se lanza como proceso hijo desde la ruta normalizada ("C:\"), porque
// process.chdir() no aplica cambios que solo afectan a las mayúsculas.
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { join } from "node:path";

const root = realpathSync.native(process.cwd());
const vitest = join(root, "node_modules", "vitest", "vitest.mjs");

const { status } = spawnSync(process.execPath, [vitest, ...process.argv.slice(2)], {
  cwd: root,
  stdio: "inherit",
});
process.exit(status ?? 1);
