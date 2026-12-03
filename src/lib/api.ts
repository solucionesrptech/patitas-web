import "server-only";

const API_URL = process.env.API_URL ?? "http://localhost:3001";
// Clave interna entre servidores: la API (y el WAF de Vercel) rechaza toda petición sin ella.
// Sin prefijo NEXT_PUBLIC_: nunca llega al navegador. En local puede quedar vacía.
const CLAVE_INTERNA = process.env.API_CLAVE_INTERNA;

/** Llamada a patitas-api desde el servidor de Next (el navegador nunca ve el token ni la clave). */
export async function apiFetch(ruta: string, init: RequestInit & { token?: string } = {}) {
  const { token, headers, ...resto } = init;
  return fetch(`${API_URL}${ruta}`, {
    ...resto,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(CLAVE_INTERNA ? { "x-patitas-clave": CLAVE_INTERNA } : {}),
    },
  });
}
