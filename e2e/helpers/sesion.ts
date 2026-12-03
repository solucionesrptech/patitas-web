import fs from "node:fs";
import path from "node:path";

export const API_URL = process.env.E2E_API_URL ?? "http://localhost:3001";

/** Archivos generados por auth.setup.ts (ignorados por git). */
export const DIR_AUTH = path.resolve(__dirname, "../.auth");
export const ESTADO_SUPER = path.join(DIR_AUTH, "superusuario.json");
export const ESTADO_ADMIN = path.join(DIR_AUTH, "administradora.json");
export const TOKENS = path.join(DIR_AUTH, "tokens.json");

export function tokenDe(rol: "superusuario" | "administradora"): string {
  const tokens = JSON.parse(fs.readFileSync(TOKENS, "utf8")) as Record<string, string>;
  return tokens[rol];
}

/** Sufijo único por ejecución y proyecto (los nombres de catálogo son únicos y no se borran). */
export function unico(proyecto: string): string {
  return `${proyecto === "movil" ? "M" : "E"}${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}
