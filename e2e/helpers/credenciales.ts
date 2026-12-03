import fs from "node:fs";
import path from "node:path";

/**
 * Lee las credenciales de prueba (seed) desde patitas-api/.env.
 * Nunca se escriben en las pruebas ni se imprimen.
 */
function leerEnvApi(): Record<string, string> {
  const ruta = path.resolve(__dirname, "../../../patitas-api/.env");
  const contenido = fs.readFileSync(ruta, "utf8");
  const vars: Record<string, string> = {};
  for (const linea of contenido.split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let valor = m[2];
    if ((valor.startsWith('"') && valor.endsWith('"')) || (valor.startsWith("'") && valor.endsWith("'"))) {
      valor = valor.slice(1, -1);
    }
    vars[m[1]] = valor;
  }
  return vars;
}

export type RolPrueba = "superusuario" | "administradora";

export function credenciales(rol: RolPrueba): { usuario: string; password: string } {
  const env = leerEnvApi();
  const prefijo = rol === "superusuario" ? "SEED_SUPERUSUARIO" : "SEED_ADMINISTRADORA";
  const usuario = env[`${prefijo}_USUARIO`];
  const password = env[`${prefijo}_PASSWORD`];
  if (!usuario || !password) throw new Error(`Faltan las variables ${prefijo}_USUARIO/PASSWORD en patitas-api/.env`);
  return { usuario, password };
}
